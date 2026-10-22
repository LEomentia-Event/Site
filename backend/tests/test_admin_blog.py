# Admin space (auth, posts CRUD, hotspots, AI generation) + public blog-showcase/sitemap tests
import os
import time
import pytest
import requests
import xml.etree.ElementTree as ET

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
EMAIL = "contact@leomentia-event.fr"
PASSWORD = "Leomentia-DGEKfNwM"


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{BASE_URL}/api/admin/login", json={"email": EMAIL, "password": PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code} {r.text}")
    return r.json()["token"]


@pytest.fixture(scope="module")
def H(token):
    return {"Authorization": f"Bearer {token}"}


# ---- Auth ----
class TestAuth:
    def test_login_ok(self, token):
        assert isinstance(token, str) and len(token) > 20

    def test_login_wrong_password(self):
        r = requests.post(f"{BASE_URL}/api/admin/login", json={"email": EMAIL, "password": "wrong-pass"})
        assert r.status_code == 401
        assert "detail" in r.json()

    def test_me(self, H):
        r = requests.get(f"{BASE_URL}/api/admin/me", headers=H)
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == EMAIL and "password_hash" not in d and "_id" not in d

    def test_me_no_token(self):
        assert requests.get(f"{BASE_URL}/api/admin/me").status_code == 401

    def test_me_bad_token(self):
        assert requests.get(f"{BASE_URL}/api/admin/me", headers={"Authorization": "Bearer abc"}).status_code == 401

    def test_post_blog_requires_auth(self):
        r = requests.post(f"{BASE_URL}/api/blog", json={"title": "TEST_x", "slug": "test-x", "excerpt": "x", "content": "x", "category": "x"})
        assert r.status_code == 401


# ---- CRUD on a temporary draft ----
class TestCrud:
    def test_full_crud_and_hotspot(self, H):
        payload = {"title": "TEST_Draft", "slug": "test-draft-admin", "excerpt": "e", "content": "<p>c</p>",
                   "category": "Test", "is_published": False}
        r = requests.post(f"{BASE_URL}/api/blog", json=payload, headers=H)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            # list includes drafts
            lst = requests.get(f"{BASE_URL}/api/admin/posts", headers=H).json()
            assert any(p["id"] == pid and p["is_published"] is False for p in lst)
            assert len([p for p in lst if p.get("is_published")]) >= 7
            # public must not expose draft
            assert requests.get(f"{BASE_URL}/api/blog/test-draft-admin").status_code == 404
            # get
            g = requests.get(f"{BASE_URL}/api/admin/posts/{pid}", headers=H)
            assert g.status_code == 200 and g.json()["title"] == "TEST_Draft"
            # update
            u = requests.put(f"{BASE_URL}/api/admin/posts/{pid}", headers=H,
                             json={"title": "TEST_Updated", "faq": [{"question": "Q?", "answer": "A"}]})
            assert u.status_code == 200 and u.json()["title"] == "TEST_Updated"
            g = requests.get(f"{BASE_URL}/api/admin/posts/{pid}", headers=H).json()
            assert g["title"] == "TEST_Updated" and g["faq"][0]["question"] == "Q?"
            # hotspot invalid
            bad = requests.put(f"{BASE_URL}/api/admin/posts/{pid}/hotspot", headers=H, json={"hotspot": "nope"})
            assert bad.status_code == 400
            # hotspot uniqueness: take 'table' from its current owner then restore
            owner = next((p for p in lst if p.get("showcase_hotspot") == "table"), None)
            r2 = requests.put(f"{BASE_URL}/api/admin/posts/{pid}/hotspot", headers=H, json={"hotspot": "table"})
            assert r2.status_code == 200
            lst2 = requests.get(f"{BASE_URL}/api/admin/posts", headers=H).json()
            owners = [p["id"] for p in lst2 if p.get("showcase_hotspot") == "table"]
            assert owners == [pid]
            if owner:
                requests.put(f"{BASE_URL}/api/admin/posts/{owner['id']}/hotspot", headers=H, json={"hotspot": "table"})
                lst3 = requests.get(f"{BASE_URL}/api/admin/posts", headers=H).json()
                assert [p["id"] for p in lst3 if p.get("showcase_hotspot") == "table"] == [owner["id"]]
            # 404s
            assert requests.get(f"{BASE_URL}/api/admin/posts/nonexistent", headers=H).status_code == 404
            assert requests.put(f"{BASE_URL}/api/admin/posts/nonexistent", headers=H, json={"title": "x"}).status_code == 404
        finally:
            d = requests.delete(f"{BASE_URL}/api/admin/posts/{pid}", headers=H)
            assert d.status_code == 200
        assert requests.get(f"{BASE_URL}/api/admin/posts/{pid}", headers=H).status_code == 404

    def test_admin_posts_no_auth(self):
        assert requests.get(f"{BASE_URL}/api/admin/posts").status_code == 401


# ---- Public ----
class TestPublic:
    def test_showcase(self):
        r = requests.get(f"{BASE_URL}/api/blog-showcase")
        assert r.status_code == 200
        d = r.json()
        assert set(d.keys()) == {"lieu", "floral", "table", "coordination"}
        assert d["lieu"] == "/blog/mariage-sur-mesure-lieu-scenographie"
        assert d["floral"] == "/blog/scenographie-florale-mariage"
        assert d["table"] == "/blog/plan-de-table-mariage"
        assert d["coordination"] == "/blog/coordination-prestataires-mariage"

    def test_sitemap(self):
        r = requests.get(f"{BASE_URL}/api/sitemap-blog.xml")
        assert r.status_code == 200
        assert "application/xml" in r.headers["content-type"]
        root = ET.fromstring(r.content)
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "image": "http://www.google.com/schemas/sitemap-image/1.1"}
        urls = root.findall("s:url", ns)
        assert len(urls) == 7, len(urls)
        assert len(root.findall(".//image:image", ns)) >= 7
        locs = [u.find("s:loc", ns).text for u in urls]
        assert all(l.startswith("https://leomentia-event.fr/blog/") for l in locs)


# ---- AI generation ----
class TestGenerate:
    def test_invalid_link(self, H):
        r = requests.post(f"{BASE_URL}/api/admin/generate", headers=H, json={"instagram_url": "https://example.com/foo"})
        assert r.status_code == 400

    def test_empty(self, H):
        assert requests.post(f"{BASE_URL}/api/admin/generate", headers=H, json={}).status_code == 400

    def test_generate_no_auth(self):
        assert requests.post(f"{BASE_URL}/api/admin/generate", json={"topic": "x"}).status_code == 401

    def test_generate_real(self, H):
        r = requests.post(f"{BASE_URL}/api/admin/generate", headers=H,
                          json={"instagram_url": "https://www.instagram.com/p/DWjSWzEDBK0/"})
        assert r.status_code == 200
        job_id = r.json()["job_id"]
        job = None
        for _ in range(60):
            time.sleep(5)
            job = requests.get(f"{BASE_URL}/api/admin/jobs/{job_id}", headers=H).json()
            if job["status"] != "running":
                break
        assert job["status"] == "done", job
        pid = job["post_id"]
        try:
            p = requests.get(f"{BASE_URL}/api/admin/posts/{pid}", headers=H).json()
            print("GENERATED:", p["title"], p["slug"], len(p["content"]), len(p["faq"]))
            assert p["is_published"] is False
            assert p["title"] and "<" in p["content"]
            assert isinstance(p["faq"], list) and len(p["faq"]) >= 3
            assert p["instagram_url"] == "https://www.instagram.com/p/DWjSWzEDBK0/"
            assert p["showcase_hotspot"] is None
        finally:
            assert requests.delete(f"{BASE_URL}/api/admin/posts/{pid}", headers=H).status_code == 200
