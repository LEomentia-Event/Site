import os
import re
import json
import uuid
import asyncio
import logging
import unicodedata
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import httpx
import jwt
from fastapi import APIRouter, HTTPException, Request, Depends
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

logger = logging.getLogger("admin")
db = AsyncIOMotorClient(os.environ['MONGO_URL'])[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"
SITE_URL = os.environ['SITE_URL'].rstrip('/')
HOTSPOTS = {
    "lieu": "Recherche & négociation du lieu",
    "floral": "Scénographie florale sur-mesure",
    "table": "Art de la table & décoration",
    "coordination": "Coordination des prestataires",
}

router = APIRouter(prefix="/api/admin")
_running_tasks = set()
public_router = APIRouter(prefix="/api")


# ============== AUTH ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_token(email: str) -> str:
    payload = {"sub": email, "type": "access", "exp": datetime.now(timezone.utc) + timedelta(hours=12)}
    return jwt.encode(payload, os.environ['JWT_SECRET'], algorithm=JWT_ALGORITHM)


async def seed_admin():
    email = os.environ['ADMIN_EMAIL'].lower()
    password = os.environ['ADMIN_PASSWORD']
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one({
            "email": email, "password_hash": hash_password(password), "name": "Virginie",
            "role": "admin", "created_at": datetime.now(timezone.utc).isoformat(),
        })
    elif not verify_password(password, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(password)}})


async def get_admin(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Non authentifié")
    try:
        payload = jwt.decode(auth[7:], os.environ['JWT_SECRET'], algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expirée")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Jeton invalide")
    user = await db.users.find_one({"email": payload.get("sub"), "role": "admin"}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    return user


class LoginIn(BaseModel):
    email: str
    password: str


@router.post("/login")
async def admin_login(data: LoginIn, request: Request):
    email = data.email.strip().lower()
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "").split(",")[0].strip()
    identifier = f"{ip}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    now = datetime.now(timezone.utc)
    if attempt and attempt.get("count", 0) >= 5:
        locked_until = datetime.fromisoformat(attempt["last"]) + timedelta(minutes=15)
        if now < locked_until:
            raise HTTPException(status_code=429, detail="Trop de tentatives. Réessayez dans 15 minutes.")
        await db.login_attempts.delete_one({"identifier": identifier})
    user = await db.users.find_one({"email": email, "role": "admin"})
    if not user or not verify_password(data.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier}, {"$inc": {"count": 1}, "$set": {"last": now.isoformat()}}, upsert=True
        )
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    await db.login_attempts.delete_one({"identifier": identifier})
    return {"token": create_token(email), "user": {"email": email, "name": user.get("name", "Admin")}}


@router.get("/me")
async def admin_me(user: dict = Depends(get_admin)):
    return user


# ============== HELPERS ==============

def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:80]


def instagram_code(url: str) -> Optional[str]:
    m = re.search(r"instagram\.com/(?:[^/]+/)?(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)", url or "")
    return m.group(1) if m else None


async def fetch_instagram_caption(url: str) -> str:
    code = instagram_code(url)
    if not code:
        return ""
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r = await c.get("https://www.instagram.com/api/v1/oembed/", params={"url": f"https://www.instagram.com/p/{code}/"})
        if r.status_code == 200:
            return r.json().get("title", "") or ""
    except Exception as e:
        logger.warning(f"Instagram oEmbed failed: {e}")
    return ""


async def unique_slug(base: str, exclude_id: Optional[str] = None) -> str:
    slug, i = base or "article", 2
    while await db.blog_posts.find_one({"slug": slug, **({"id": {"$ne": exclude_id}} if exclude_id else {})}):
        slug = f"{base}-{i}"
        i += 1
    return slug


async def notify_indexnow(urls: List[str], request: Request):
    # Only ping from the real production domain (never from preview).
    origin = request.headers.get("origin", "") or request.headers.get("referer", "")
    host = SITE_URL.split("://", 1)[-1]
    if host not in origin:
        return
    key = os.environ['INDEXNOW_KEY']
    payload = {"host": host, "key": key, "keyLocation": f"{SITE_URL}/{key}.txt", "urlList": urls}
    try:
        async with httpx.AsyncClient(timeout=10) as c:
            await c.post("https://api.indexnow.org/indexnow", json=payload)
    except Exception as e:
        logger.warning(f"IndexNow failed: {e}")


# ============== AI GENERATION ==============

SYSTEM_PROMPT = """Tu es la plume de Virginie, Wedding Planner & Designer chez Léomentia Event (Hauts-de-France : Valenciennes, Lille, Nord). Tu écris des articles de blog en français, chaleureux, élégants et experts, optimisés SEO (Google) et GEO (moteurs de réponse IA : ChatGPT, Perplexity, Google AI Overviews).

Règles de rédaction :
- 1200 à 1700 mots, tutoiement interdit : vouvoiement des futurs mariés.
- Le premier paragraphe répond directement et clairement à la question principale (réponse citable en 2-3 phrases).
- Structure claire : sous-titres <h2> formulés comme les questions que les couples tapent sur Google, <h3> si utile, listes à puces ou numérotées, paragraphes courts.
- Ajoute un encadré « En bref » au début : <div class="key-takeaways"><p><strong>En bref</strong></p><ul>…3 à 5 points…</ul></div>
- Intègre naturellement le mot-clé principal et ses variantes, ainsi que l'ancrage local (Hauts-de-France, Nord, Valenciennes) sans bourrage.
- Mets en avant l'expertise de Léomentia Event (« en tant que wedding planner, je… ») avec des conseils concrets et actionnables.
- N'invente AUCUN chiffre, prix, statistique, nom de prestataire, de lieu ou de client.
- Ne mentionne jamais de nom de famille.
- Inclus 2 ou 3 liens internes pertinents en HTML : <a href="/services">nos prestations</a>, <a href="/galerie">la galerie</a>, <a href="/contact">contact</a>, ou un des articles existants fournis.
- Termine par une conclusion avec un appel à l'action doux vers l'appel découverte gratuit.
- HTML autorisé dans "content" uniquement : h2, h3, p, ul, ol, li, strong, em, a, blockquote, div.key-takeaways. Pas de h1, pas de FAQ dans le content.

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, au format :
{"title": "titre H1 accrocheur (max 65 caractères, mot-clé au début)", "meta_description": "150-160 caractères", "excerpt": "résumé de 1-2 phrases pour la liste du blog", "category": "une catégorie courte (ex : Organisation, Décoration, Réception, Inspiration)", "focus_keyword": "mot-clé principal", "content": "<p>…HTML…</p>", "faq": [{"question": "…?", "answer": "réponse autonome de 2-4 phrases"}]}
La FAQ contient 4 à 6 questions réellement posées par les futurs mariés."""


async def run_generation(job_id: str, instagram_url: str, topic: str, hotspot: Optional[str]):
    try:
        caption = await fetch_instagram_caption(instagram_url) if instagram_url else ""
        existing = await db.blog_posts.find({"is_published": True}, {"_id": 0, "title": 1, "slug": 1}).to_list(50)
        links = "\n".join(f"- {p['title']} : /blog/{p['slug']}" for p in existing)
        theme = topic or (HOTSPOTS.get(hotspot) if hotspot else "") or ""
        prompt = (
            f"Thème / angle souhaité : {theme or 'déduis-le de la publication Instagram'}\n\n"
            f"Légende de la publication Instagram de Virginie (source d'inspiration, à enrichir largement) :\n"
            f"{caption or '(indisponible — rédige à partir du thème avec ton expertise)'}\n\n"
            f"Articles existants pour le maillage interne :\n{links or '(aucun)'}"
        )
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'], session_id=f"blog-{job_id}", system_message=SYSTEM_PROMPT
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        text = ""
        async for ev in chat.stream_message(UserMessage(text=prompt)):
            if isinstance(ev, TextDelta):
                text += ev.content
            elif isinstance(ev, StreamDone):
                break
        data = json.loads(text[text.find("{"): text.rfind("}") + 1])
        slug = await unique_slug(slugify(data.get("focus_keyword") or data["title"]))
        now = datetime.now(timezone.utc).isoformat()
        post = {
            "id": str(uuid.uuid4()), "title": data["title"], "slug": slug,
            "excerpt": data.get("excerpt", ""), "meta_description": data.get("meta_description", ""),
            "content": data["content"], "category": data.get("category", "Conseils"),
            "focus_keyword": data.get("focus_keyword", ""), "faq": data.get("faq", []),
            "image_url": "/images/showcase.webp", "author": "Virginie", "is_published": False,
            "post_type": "article", "prestations": [], "gallery_images": [], "drive_folder_id": None,
            "instagram_url": instagram_url or None, "showcase_hotspot": None,
            "created_at": now, "updated_at": now,
        }
        await db.blog_posts.insert_one(post)
        if hotspot in HOTSPOTS:
            await set_hotspot(post["id"], hotspot)
        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"status": "done", "post_id": post["id"]}})
    except Exception as e:
        logger.exception("AI generation failed")
        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"status": "error", "error": str(e)[:300]}})


async def set_hotspot(post_id: str, hotspot: Optional[str]):
    if hotspot:
        await db.blog_posts.update_many({"showcase_hotspot": hotspot, "id": {"$ne": post_id}}, {"$set": {"showcase_hotspot": None}})
    await db.blog_posts.update_one({"id": post_id}, {"$set": {"showcase_hotspot": hotspot or None}})


class GenerateIn(BaseModel):
    instagram_url: Optional[str] = ""
    topic: Optional[str] = ""
    hotspot: Optional[str] = None


@router.post("/generate")
async def generate_article(data: GenerateIn, _: dict = Depends(get_admin)):
    if not (data.instagram_url or data.topic or data.hotspot):
        raise HTTPException(status_code=400, detail="Indiquez un lien Instagram ou un thème.")
    if data.instagram_url and not instagram_code(data.instagram_url):
        raise HTTPException(status_code=400, detail="Lien Instagram invalide.")
    job_id = str(uuid.uuid4())
    await db.ai_jobs.insert_one({"id": job_id, "status": "running", "created_at": datetime.now(timezone.utc).isoformat()})
    task = asyncio.create_task(run_generation(job_id, data.instagram_url or "", data.topic or "", data.hotspot))
    _running_tasks.add(task)
    task.add_done_callback(_running_tasks.discard)
    return {"job_id": job_id}


@router.get("/jobs/{job_id}")
async def get_job(job_id: str, _: dict = Depends(get_admin)):
    job = await db.ai_jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Tâche introuvable")
    started = datetime.fromisoformat(job["created_at"])
    if job["status"] == "running" and datetime.now(timezone.utc) - started > timedelta(minutes=6):
        job.update(status="error", error="La rédaction a été interrompue, relancez la génération.")
        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"status": "error", "error": job["error"]}})
    return job


# ============== ADMIN CRUD ==============

class PostUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    excerpt: Optional[str] = None
    meta_description: Optional[str] = None
    content: Optional[str] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    gallery_images: Optional[List[str]] = None
    faq: Optional[List[dict]] = None
    instagram_url: Optional[str] = None
    is_published: Optional[bool] = None


@router.get("/posts")
async def list_posts(_: dict = Depends(get_admin)):
    return await db.blog_posts.find({}, {"_id": 0, "content": 0}).sort("created_at", -1).to_list(200)


@router.get("/posts/{post_id}")
async def get_post(post_id: str, _: dict = Depends(get_admin)):
    post = await db.blog_posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Article introuvable")
    return post


@router.put("/posts/{post_id}")
async def update_post(post_id: str, data: PostUpdate, request: Request, _: dict = Depends(get_admin)):
    post = await db.blog_posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Article introuvable")
    changes = data.model_dump(exclude_none=True)
    if "slug" in changes:
        changes["slug"] = await unique_slug(slugify(changes["slug"]), exclude_id=post_id)
    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.blog_posts.update_one({"id": post_id}, {"$set": changes})
    updated = await db.blog_posts.find_one({"id": post_id}, {"_id": 0})
    if updated.get("is_published"):
        await notify_indexnow([f"{SITE_URL}/blog/{updated['slug']}", f"{SITE_URL}/blog"], request)
    return updated


class HotspotIn(BaseModel):
    hotspot: Optional[str] = None


@router.put("/posts/{post_id}/hotspot")
async def update_hotspot(post_id: str, data: HotspotIn, _: dict = Depends(get_admin)):
    if data.hotspot and data.hotspot not in HOTSPOTS:
        raise HTTPException(status_code=400, detail="Point inconnu")
    if not await db.blog_posts.find_one({"id": post_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Article introuvable")
    await set_hotspot(post_id, data.hotspot)
    return {"ok": True}


@router.delete("/posts/{post_id}")
async def delete_post(post_id: str, _: dict = Depends(get_admin)):
    res = await db.blog_posts.delete_one({"id": post_id})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="Article introuvable")
    return {"ok": True}


# ============== PUBLIC ==============

@public_router.get("/blog-showcase")
async def blog_showcase():
    posts = await db.blog_posts.find(
        {"is_published": True, "showcase_hotspot": {"$ne": None}}, {"_id": 0, "slug": 1, "showcase_hotspot": 1}
    ).to_list(20)
    return {p["showcase_hotspot"]: f"/blog/{p['slug']}" for p in posts if p.get("showcase_hotspot")}


def _xml(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


@public_router.get("/sitemap-blog.xml")
async def sitemap_blog():
    posts = await db.blog_posts.find({"is_published": True}, {"_id": 0, "slug": 1, "image_url": 1, "gallery_images": 1, "created_at": 1, "updated_at": 1}).to_list(500)
    items = []
    for p in posts:
        lastmod = str(p.get("updated_at") or p.get("created_at") or "")[:10]
        imgs = [i for i in [p.get("image_url"), *(p.get("gallery_images") or [])] if i][:20]
        img_xml = "".join(
            f"<image:image><image:loc>{_xml(i if i.startswith('http') else SITE_URL + i)}</image:loc></image:image>" for i in imgs
        )
        items.append(
            f"<url><loc>{SITE_URL}/blog/{_xml(p['slug'])}</loc>"
            + (f"<lastmod>{lastmod}</lastmod>" if lastmod else "")
            + f"<changefreq>monthly</changefreq><priority>0.7</priority>{img_xml}</url>"
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'
        + "".join(items) + "</urlset>"
    )
    return Response(content=xml, media_type="application/xml", headers={"Cache-Control": "public, max-age=900"})
