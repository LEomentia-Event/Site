from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
import json
import hashlib
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
import re
from html import escape
from datetime import datetime, timezone, timedelta
import hmac
import asyncio
import httpx
import time

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from admin import router as admin_router, public_router as admin_public_router, seed_admin, get_admin, unique_slug, slugify  # noqa: E402

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Brevo (transactional email) configuration
BREVO_API_KEY = os.environ.get('BREVO_API_KEY', '')
BREVO_SENDER_EMAIL = os.environ.get('BREVO_SENDER_EMAIL', '')
BREVO_SENDER_NAME = os.environ.get('BREVO_SENDER_NAME', 'Léomentia Event')
RECIPIENT_EMAIL = os.environ.get('RECIPIENT_EMAIL', 'contact@leomentia-event.fr')
BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'
INSTAGRAM_URL = os.environ.get('INSTAGRAM_URL', 'https://www.instagram.com/leomentia.event/')
REMINDER_DELAY_HOURS = 48
QUESTIONNAIRE_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeaox4gND8DxI5fViMA8T4cwXs4B5sm90qhyJcynr-65fJeDg/viewform'

# Google Drive gallery configuration
GOOGLE_DRIVE_API_KEY = os.environ.get('GOOGLE_DRIVE_API_KEY', '')
GOOGLE_DRIVE_ROOT_FOLDER_ID = os.environ.get('GOOGLE_DRIVE_ROOT_FOLDER_ID', '')
GALLERY_EXCLUDE_FOLDERS = [
    s.strip().lower()
    for s in os.environ.get('GALLERY_EXCLUDE_FOLDERS', 'Vidéos sur le site').split(',')
    if s.strip()
]
DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'
DRIVE_CACHE_TTL = 300  # seconds — auto-refresh window for Drive changes
_drive_cache = {"data": None, "ts": 0.0}
_drive_video_cache = {"data": None, "ts": 0.0}
MEDIA_CACHE_DIR = ROOT_DIR / "media_cache"
MEDIA_CACHE_DIR.mkdir(exist_ok=True)
_media_locks = {}

# Google Places (business reviews) configuration
GOOGLE_PLACES_API_KEY = os.environ.get('GOOGLE_PLACES_API_KEY', '')
GOOGLE_PLACE_ID = os.environ.get('GOOGLE_PLACE_ID', '')
GOOGLE_PLACE_QUERY = os.environ.get('GOOGLE_PLACE_QUERY', 'Léomentia Event')
PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText'
PLACES_DETAILS_URL = 'https://places.googleapis.com/v1/places/'
REVIEWS_CACHE_TTL = 3600  # short in-memory cache (1h) to limit Places billing
_reviews_cache = {"data": None, "ts": 0.0}
_resolved_place_id = {"id": GOOGLE_PLACE_ID or None}

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

# ============== MODELS ==============

class ContactForm(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    phone: Optional[str] = None
    wedding_date: Optional[str] = None
    wedding_location: Optional[str] = None
    guest_count: Optional[str] = None
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ContactFormCreate(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    wedding_date: Optional[str] = None
    wedding_location: Optional[str] = None
    guest_count: Optional[str] = None
    message: str

class Testimonial(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    couple_names: str
    wedding_date: str
    content: str
    rating: int = 5
    image_url: Optional[str] = None
    is_featured: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TestimonialCreate(BaseModel):
    couple_names: str
    wedding_date: str
    content: str
    rating: int = 5
    image_url: Optional[str] = None
    is_featured: bool = False

class BlogPost(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    slug: str
    excerpt: str
    content: str
    image_url: Optional[str] = None
    category: str
    author: str = "Virginie"
    is_published: bool = True
    post_type: str = "article"  # "article" | "real_wedding"
    couple_names: Optional[str] = None
    location: Optional[str] = None
    venue: Optional[str] = None
    event_date: Optional[str] = None
    prestations: List[str] = []
    gallery_images: List[str] = []
    drive_folder_id: Optional[str] = None
    meta_description: Optional[str] = None
    focus_keyword: Optional[str] = None
    faq: List[dict] = []
    instagram_url: Optional[str] = None
    showcase_hotspot: Optional[str] = None
    updated_at: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BlogPostCreate(BaseModel):
    title: str
    slug: str
    excerpt: str
    content: str
    image_url: Optional[str] = None
    category: str
    author: str = "Virginie"
    is_published: bool = True
    post_type: str = "article"
    couple_names: Optional[str] = None
    location: Optional[str] = None
    venue: Optional[str] = None
    event_date: Optional[str] = None
    prestations: List[str] = []
    gallery_images: List[str] = []
    drive_folder_id: Optional[str] = None

class GalleryItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: Optional[str] = None
    image_url: str
    category: str
    is_featured: bool = False
    order: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GalleryItemCreate(BaseModel):
    title: str
    description: Optional[str] = None
    image_url: str
    category: str
    is_featured: bool = False
    order: int = 0

# ============== ROUTES ==============

@api_router.get("/")
async def root():
    return {"message": "Léomentia Event API"}

async def send_brevo_email(to_email: str, to_name: str, subject: str, html_content: str, reply_to: Optional[dict] = None):
    """Send a single transactional email via Brevo. Returns True on success."""
    if not (BREVO_API_KEY and BREVO_SENDER_EMAIL):
        logger.warning("BREVO_API_KEY/BREVO_SENDER_EMAIL not configured; email skipped")
        return False
    payload = {
        "sender": {"email": BREVO_SENDER_EMAIL, "name": BREVO_SENDER_NAME},
        "to": [{"email": to_email, "name": to_name}],
        "subject": subject,
        "htmlContent": html_content,
    }
    if reply_to:
        payload["replyTo"] = reply_to
    last_status, last_text = None, ""
    for attempt in range(1, 4):  # up to 3 attempts (handles transient Brevo 401/5xx)
        try:
            async with httpx.AsyncClient(timeout=15) as http_client:
                resp = await http_client.post(
                    BREVO_API_URL,
                    headers={
                        "api-key": BREVO_API_KEY,
                        "content-type": "application/json",
                        "accept": "application/json",
                    },
                    json=payload,
                )
            if resp.status_code in (200, 201):
                if attempt > 1:
                    logger.info(f"Brevo email sent to {to_email} on attempt {attempt}")
                else:
                    logger.info(f"Brevo email sent to {to_email} ({subject})")
                return True
            last_status, last_text = resp.status_code, resp.text
            logger.warning(f"Brevo attempt {attempt} failed ({resp.status_code}) to {to_email}: {resp.text[:160]}")
        except Exception as e:
            last_text = str(e)
            logger.warning(f"Brevo attempt {attempt} exception to {to_email}: {e}")
        if attempt < 3:
            await asyncio.sleep(1.2)
    logger.error(f"Brevo email failed after retries (last {last_status}) to {to_email}: {last_text[:200]}")
    return False


# Contact endpoints
@api_router.post("/contact")
async def submit_contact_form(form_data: ContactFormCreate):
    contact = ContactForm(**form_data.model_dump())
    doc = contact.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()

    doc['reminder_due_at'] = (contact.created_at + timedelta(hours=REMINDER_DELAY_HOURS)).isoformat()
    doc['questionnaire_completed'] = False
    doc['reminder_sent'] = False

    # Always persist the lead first, so nothing is ever lost even if email fails
    await db.contacts.insert_one(doc)
    
    # 1) Notification email to Virginie
    admin_html = f"""
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h2 style="color: #3d211a; border-bottom: 2px solid #99824d; padding-bottom: 10px;">
                    Nouvelle demande de contact - Léomentia Event
                </h2>
                <div style="background: #FFFCF8; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p><strong>Prénom:</strong> {escape(contact.name)}</p>
                    <p><strong>Email:</strong> {escape(contact.email)}</p>
                    <p><strong>Téléphone:</strong> {escape(contact.phone or 'Non renseigné')}</p>
                    <p><strong>Message:</strong></p>
                    <p style="background: white; padding: 15px; border-left: 3px solid #99824d; white-space: pre-line;">
                        {escape(contact.message)}
                    </p>
                </div>
                <p style="color: #666; font-size: 12px;">
                    Envoyé depuis le site Léomentia Event
                </p>
            </div>
            """
    admin_sent = await send_brevo_email(
        to_email=RECIPIENT_EMAIL,
        to_name="Virginie Bocquelet",
        subject=f"Nouvelle demande de {contact.name} - Léomentia Event",
        html_content=admin_html,
        reply_to={"email": contact.email, "name": contact.name},
    )

    # 2) Confirmation email to the client
    first_name = contact.name.split(' ')[0] if contact.name else ''
    client_html = f"""
            <div style="font-family: 'Georgia', 'Times New Roman', serif; max-width: 600px; margin: 0 auto; background: #FFFCF8; padding: 40px 32px; color: #3d211a;">
                <p style="text-align: center; letter-spacing: 4px; text-transform: uppercase; font-size: 12px; color: #99824d; font-family: Arial, sans-serif; margin-bottom: 24px;">
                    Léomentia Event
                </p>
                <p style="font-size: 16px; line-height: 1.7;">Bonjour {escape(first_name)},</p>
                <p style="font-size: 16px; line-height: 1.7;">
                    Je vous remercie chaleureusement pour votre message et pour l'intérêt que vous portez à mon travail.
                </p>
                <p style="font-size: 16px; line-height: 1.7;">
                    C'est toujours un immense plaisir de découvrir de nouveaux projets et d'imaginer les contours d'un événement unique, sur mesure et qui vous ressemble.
                </p>
                <p style="font-size: 16px; line-height: 1.7;">
                    Votre demande est bien arrivée entre mes mains. Je l'étudie avec la plus grande attention et je reviens vers vous sous <strong>48 heures (jours ouvrés)</strong> pour que nous puissions échanger de vive voix sur vos envies, vos attentes et l'organisation de ce joli moment.
                </p>
                <div style="background: #ffffff; border: 1px solid #e6ddcf; border-radius: 8px; padding: 24px; margin: 28px 0; text-align: center;">
                    <p style="font-size: 16px; line-height: 1.7; margin: 0 0 18px;">
                        Pour préparer au mieux notre échange, je vous invite à remplir ce court questionnaire : il me permettra de mieux connaître votre projet (date, lieu, nombre d'invités, envies…).
                    </p>
                    <a href="{QUESTIONNAIRE_URL}" target="_blank" style="display: inline-block; background: #99824d; color: #ffffff; font-family: Arial, sans-serif; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; padding: 14px 28px; border-radius: 4px;">
                        Remplir le questionnaire
                    </a>
                    <p style="font-family: Arial, sans-serif; font-size: 12px; color: #99824d; margin: 16px 0 0;">
                        Si le bouton ne fonctionne pas : <a href="{QUESTIONNAIRE_URL}" style="color: #99824d;">{QUESTIONNAIRE_URL}</a>
                    </p>
                </div>
                <p style="font-size: 16px; line-height: 1.7;">
                    En attendant, n'hésitez pas à faire un tour sur <a href="{INSTAGRAM_URL}" style="color: #99824d; font-weight: bold; text-decoration: none;">mon compte Instagram</a> pour découvrir mon univers et mes dernières réalisations.
                </p>
                <p style="font-size: 16px; line-height: 1.7; margin-top: 28px;">À très bientôt,</p>
                <p style="font-family: 'Georgia', serif; font-size: 22px; color: #99824d; margin-top: 4px;">Virginie</p>
                <hr style="border: none; border-top: 1px solid #e6ddcf; margin: 32px 0 16px;" />
                <p style="text-align: center; font-size: 12px; color: #99824d; font-family: Arial, sans-serif;">
                    Léomentia Event — Wedding Planner &amp; Designer
                </p>
            </div>
            """
    client_sent = await send_brevo_email(
        to_email=contact.email,
        to_name=contact.name,
        subject="Léomentia Event \u2728 Parlons de votre joli projet",
        html_content=client_html,
        reply_to={"email": RECIPIENT_EMAIL, "name": "Virginie - Léomentia Event"},
    )

    if not admin_sent:
        logger.error(
            "LEAD SAVED but notification email NOT sent (Brevo blocked). "
            "Check Brevo account 'Authorised IPs' security setting."
        )

    result = contact.model_dump()
    result['created_at'] = doc['created_at']
    result['email_sent'] = bool(admin_sent)
    result['client_email_sent'] = bool(client_sent)
    return result

@api_router.get("/contacts", response_model=List[ContactForm])
async def get_contacts(_: dict = Depends(get_admin)):
    contacts = await db.contacts.find({}, {"_id": 0}).to_list(1000)
    for contact in contacts:
        if isinstance(contact.get('created_at'), str):
            contact['created_at'] = datetime.fromisoformat(contact['created_at'])
    return contacts

# Testimonials endpoints
@api_router.get("/testimonials", response_model=List[Testimonial])
async def get_testimonials():
    testimonials = await db.testimonials.find({}, {"_id": 0}).to_list(100)
    for t in testimonials:
        if isinstance(t.get('created_at'), str):
            t['created_at'] = datetime.fromisoformat(t['created_at'])
    return testimonials

@api_router.post("/testimonials", response_model=Testimonial)
async def create_testimonial(data: TestimonialCreate, _: dict = Depends(get_admin)):
    testimonial = Testimonial(**data.model_dump())
    doc = testimonial.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.testimonials.insert_one(doc)
    return testimonial

# Blog endpoints
@api_router.get("/blog", response_model=List[BlogPost])
async def get_blog_posts():
    posts = await db.blog_posts.find({"is_published": True}, {"_id": 0}).to_list(100)
    for post in posts:
        if isinstance(post.get('created_at'), str):
            post['created_at'] = datetime.fromisoformat(post['created_at'])
    return posts

@api_router.get("/blog/{slug}", response_model=BlogPost)
async def get_blog_post(slug: str):
    post = await db.blog_posts.find_one({"slug": slug, "is_published": True}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Article non trouvé")
    if isinstance(post.get('created_at'), str):
        post['created_at'] = datetime.fromisoformat(post['created_at'])
    # Real weddings: resolve gallery from a Drive folder if provided and not preset
    if post.get('post_type') == 'real_wedding' and post.get('drive_folder_id') and not post.get('gallery_images'):
        try:
            imgs = await _drive_album_images(post['drive_folder_id'])
            post['gallery_images'] = [i['full'] for i in imgs]
            if not post.get('image_url') and imgs:
                post['image_url'] = imgs[0]['full']
        except Exception as e:
            logger.error(f"Real wedding drive resolve failed: {e}")
    return post

@api_router.post("/blog", response_model=BlogPost)
async def create_blog_post(data: BlogPostCreate, _: dict = Depends(get_admin)):
    data.slug = await unique_slug(slugify(data.slug))
    post = BlogPost(**data.model_dump())
    doc = post.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.blog_posts.insert_one(doc)
    return post

# Gallery endpoints
@api_router.get("/gallery", response_model=List[GalleryItem])
async def get_gallery_items():
    items = await db.gallery.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    for item in items:
        if isinstance(item.get('created_at'), str):
            item['created_at'] = datetime.fromisoformat(item['created_at'])
    return items

@api_router.post("/gallery", response_model=GalleryItem)
async def create_gallery_item(data: GalleryItemCreate, _: dict = Depends(get_admin)):
    item = GalleryItem(**data.model_dump())
    doc = item.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.gallery.insert_one(doc)
    return item

# Google Drive gallery endpoints
def _drive_image_urls(file_id: str):
    return {
        "thumb": f"https://drive.google.com/thumbnail?id={file_id}&sz=w800",
        "full": f"https://drive.google.com/thumbnail?id={file_id}&sz=w2000",
    }


async def _drive_list(params: dict):
    async with httpx.AsyncClient(timeout=20) as c:
        r = await c.get(DRIVE_FILES_URL, params=params)
    if r.status_code != 200:
        logger.error(f"Drive API error {r.status_code}: {r.text[:300]}")
        raise HTTPException(status_code=502, detail="Google Drive API error")
    return r.json()


async def _drive_album_images(folder_id: str):
    q = f"'{folder_id}' in parents and mimeType contains 'image/' and trashed=false"
    images = []
    page_token = None
    while True:
        params = {
            "key": GOOGLE_DRIVE_API_KEY,
            "q": q,
            "fields": "nextPageToken, files(id,name)",
            "pageSize": 100,
            "orderBy": "name_natural",
        }
        if page_token:
            params["pageToken"] = page_token
        data = await _drive_list(params)
        for f in data.get("files", []):
            images.append({"id": f["id"], "name": f.get("name", ""), **_drive_image_urls(f["id"])})
        page_token = data.get("nextPageToken")
        if not page_token:
            break
    return images


async def fetch_drive_albums():
    common = {
        "key": GOOGLE_DRIVE_API_KEY,
        "fields": "files(id,name)",
        "pageSize": 100,
        "orderBy": "name_natural",
    }
    folder_q = (
        f"'{GOOGLE_DRIVE_ROOT_FOLDER_ID}' in parents "
        "and mimeType='application/vnd.google-apps.folder' and trashed=false"
    )
    folders = (await _drive_list({**common, "q": folder_q})).get("files", [])
    albums = []
    if folders:
        for f in folders:
            if f["name"].strip().lower() in GALLERY_EXCLUDE_FOLDERS:
                continue
            imgs = await _drive_album_images(f["id"])
            vids = await _drive_folder_videos(f["id"])
            if imgs or vids:
                albums.append({
                    "id": f["id"], "name": f["name"],
                    "count": len(imgs), "video_count": len(vids),
                    "images": imgs, "videos": vids,
                })
    else:
        imgs = await _drive_album_images(GOOGLE_DRIVE_ROOT_FOLDER_ID)
        vids = await _drive_folder_videos(GOOGLE_DRIVE_ROOT_FOLDER_ID)
        if imgs or vids:
            albums.append({
                "id": GOOGLE_DRIVE_ROOT_FOLDER_ID, "name": "Galerie",
                "count": len(imgs), "video_count": len(vids),
                "images": imgs, "videos": vids,
            })
    return albums


@api_router.get("/drive/albums")
async def get_drive_albums(refresh: int = 0):
    """Return gallery albums built from public Google Drive sub-folders."""
    if not (GOOGLE_DRIVE_API_KEY and GOOGLE_DRIVE_ROOT_FOLDER_ID):
        return {"configured": False, "albums": []}
    now = time.time()
    if not refresh and _drive_cache["data"] is not None and (now - _drive_cache["ts"] < DRIVE_CACHE_TTL):
        return {"configured": True, "cached": True, "albums": await _with_covers(_drive_cache["data"])}
    try:
        albums = await fetch_drive_albums()
        _drive_cache["data"] = albums
        _drive_cache["ts"] = now
        return {"configured": True, "cached": False, "albums": await _with_covers(albums)}
    except HTTPException:
        if _drive_cache["data"] is not None:
            return {"configured": True, "cached": True, "albums": await _with_covers(_drive_cache["data"])}
        raise


async def _with_covers(albums):
    covers = {c["album_id"]: c["image_id"] async for c in db.album_covers.find({}, {"_id": 0})}
    saved = (await db.settings.find_one({"_id": "album_order"}) or {}).get("ids", [])
    rank = {aid: i for i, aid in enumerate(saved)}
    # Albums not yet ordered (newly added Drive folders) come first.
    albums = sorted(albums, key=lambda a: rank.get(a["id"], -1))
    out = []
    for a in albums:
        cover = next((i for i in a["images"] if i["id"] == covers.get(a["id"])), None)
        out.append({**a, "cover_id": cover["id"] if cover else None, "cover": cover["thumb"] if cover else None})
    return out


class AlbumCover(BaseModel):
    album_id: str
    image_id: Optional[str] = None


class AlbumOrder(BaseModel):
    ids: List[str]


@api_router.put("/admin/album-order")
async def set_album_order(data: AlbumOrder, _: dict = Depends(get_admin)):
    await db.settings.update_one({"_id": "album_order"}, {"$set": {"ids": data.ids}}, upsert=True)
    return {"ok": True}


@api_router.put("/admin/album-cover")
async def set_album_cover(data: AlbumCover, _: dict = Depends(get_admin)):
    if data.image_id:
        await db.album_covers.update_one({"album_id": data.album_id}, {"$set": data.model_dump()}, upsert=True)
    else:
        await db.album_covers.delete_one({"album_id": data.album_id})
    return {"ok": True}


async def _drive_folder_videos(folder_id: str):
    q = f"'{folder_id}' in parents and mimeType contains 'video/' and trashed=false"
    videos = []
    page_token = None
    while True:
        params = {
            "key": GOOGLE_DRIVE_API_KEY,
            "q": q,
            "fields": "nextPageToken, files(id,name)",
            "pageSize": 100,
            "orderBy": "name_natural",
        }
        if page_token:
            params["pageToken"] = page_token
        data = await _drive_list(params)
        for f in data.get("files", []):
            videos.append({
                "id": f["id"],
                "name": f.get("name", ""),
                "embed": f"https://drive.google.com/file/d/{f['id']}/preview",
                "thumb": f"https://drive.google.com/thumbnail?id={f['id']}&sz=w800",
            })
        page_token = data.get("nextPageToken")
        if not page_token:
            break
    return videos


async def fetch_drive_videos():
    videos = await _drive_folder_videos(GOOGLE_DRIVE_ROOT_FOLDER_ID)
    folder_q = (
        f"'{GOOGLE_DRIVE_ROOT_FOLDER_ID}' in parents "
        "and mimeType='application/vnd.google-apps.folder' and trashed=false"
    )
    folders = (await _drive_list({
        "key": GOOGLE_DRIVE_API_KEY, "fields": "files(id,name)", "pageSize": 100,
        "orderBy": "name_natural", "q": folder_q,
    })).get("files", [])
    for f in folders:
        videos += await _drive_folder_videos(f["id"])
    return videos


@api_router.get("/drive/videos")
async def get_drive_videos(refresh: int = 0):
    """Return video files from the public Google Drive folder(s)."""
    if not (GOOGLE_DRIVE_API_KEY and GOOGLE_DRIVE_ROOT_FOLDER_ID):
        return {"configured": False, "videos": []}
    now = time.time()
    if not refresh and _drive_video_cache["data"] is not None and (now - _drive_video_cache["ts"] < DRIVE_CACHE_TTL):
        return {"configured": True, "cached": True, "videos": _drive_video_cache["data"]}
    try:
        videos = await fetch_drive_videos()
        _drive_video_cache["data"] = videos
        _drive_video_cache["ts"] = now
        return {"configured": True, "cached": False, "videos": videos}
    except HTTPException:
        if _drive_video_cache["data"] is not None:
            return {"configured": True, "cached": True, "videos": _drive_video_cache["data"]}
        raise


async def _ensure_media_cached(file_id: str):
    """Download the Drive file once to local disk; return the local path."""
    path = MEDIA_CACHE_DIR / file_id
    if path.exists() and path.stat().st_size > 0:
        return path
    lock = _media_locks.setdefault(file_id, asyncio.Lock())
    async with lock:
        if path.exists() and path.stat().st_size > 0:
            return path
        tmp = path.with_suffix(".part")
        download_urls = [
            f"https://drive.google.com/uc?export=download&id={file_id}",
            f"https://drive.usercontent.google.com/download?id={file_id}&export=download",
            f"{DRIVE_FILES_URL}/{file_id}?alt=media&key={GOOGLE_DRIVE_API_KEY}",
        ]
        last_status = None
        for url in download_urls:
            try:
                async with httpx.AsyncClient(timeout=180, follow_redirects=True) as c:
                    async with c.stream("GET", url) as resp:
                        last_status = resp.status_code
                        ctype = resp.headers.get("content-type", "")
                        if resp.status_code != 200 or ctype.startswith("text/html"):
                            continue
                        with open(tmp, "wb") as f:
                            async for chunk in resp.aiter_bytes(65536):
                                f.write(chunk)
                if tmp.exists() and tmp.stat().st_size > 0:
                    tmp.rename(path)
                    logger.info(f"Cached Drive media {file_id} ({path.stat().st_size} bytes)")
                    return path
            except Exception as e:
                logger.error(f"Drive download attempt failed ({url[:60]}...): {e}")
                continue
        logger.error(f"Drive download error for {file_id} (last status {last_status})")
        raise HTTPException(status_code=502, detail="Drive download error")


@api_router.get("/drive/stream/{file_id}")
async def stream_drive_file(file_id: str, request: Request):
    """Serve a Drive video from local cache (downloaded once) with HTTP Range support."""
    if not GOOGLE_DRIVE_API_KEY:
        raise HTTPException(status_code=404, detail="Drive not configured")
    path = await _ensure_media_cached(file_id)
    file_size = path.stat().st_size

    start, end = 0, file_size - 1
    status_code = 200
    range_header = request.headers.get("range")
    if range_header and range_header.startswith("bytes="):
        try:
            s, e = range_header.replace("bytes=", "").split("-")
            start = int(s) if s else 0
            end = int(e) if e else file_size - 1
            end = min(end, file_size - 1)
            start = max(0, min(start, end))
            status_code = 206
        except Exception:
            start, end = 0, file_size - 1
            status_code = 200

    chunk_size = 512 * 1024

    def iterator():
        with open(path, "rb") as f:
            f.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                data = f.read(min(chunk_size, remaining))
                if not data:
                    break
                remaining -= len(data)
                yield data

    headers = {
        "accept-ranges": "bytes",
        "content-length": str(end - start + 1),
        "cache-control": "public, max-age=86400",
    }
    if status_code == 206:
        headers["content-range"] = f"bytes {start}-{end}/{file_size}"

    media_type = "video/mp4"
    try:
        with open(path, "rb") as fh:
            head = fh.read(16)
        if head[:4] == b"\x1aE\xdf\xa3":
            media_type = "video/webm"
        elif head[4:8] == b"ftyp":
            media_type = "video/mp4"
    except Exception:
        pass

    return StreamingResponse(
        iterator(),
        status_code=status_code,
        headers=headers,
        media_type=media_type,
    )


# Google Places reviews endpoint
async def _resolve_place_id():
    """Return the Place ID: use configured value, else resolve via Text Search (New)."""
    if _resolved_place_id["id"]:
        return _resolved_place_id["id"]
    headers = {
        "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": "places.id,places.displayName",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.post(PLACES_SEARCH_URL, headers=headers,
                         json={"textQuery": GOOGLE_PLACE_QUERY, "languageCode": "fr",
                               "regionCode": "FR", "includePureServiceAreaBusinesses": True})
    if r.status_code != 200:
        logger.error(f"Places searchText error {r.status_code}: {r.text[:300]}")
        raise HTTPException(status_code=502, detail="Google Places search error")
    places = r.json().get("places", [])
    if not places:
        raise HTTPException(status_code=404, detail="Fiche Google introuvable")
    _resolved_place_id["id"] = places[0]["id"]
    logger.info(f"Resolved Google Place ID: {_resolved_place_id['id']}")
    return _resolved_place_id["id"]


async def _fetch_place_details(place_id: str):
    field_mask = "id,displayName,rating,userRatingCount,googleMapsUri,reviews"
    headers = {
        "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": field_mask,
    }
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.get(f"{PLACES_DETAILS_URL}{place_id}", headers=headers,
                        params={"languageCode": "fr"})
    if r.status_code != 200:
        logger.error(f"Places details error {r.status_code}: {r.text[:300]}")
        raise HTTPException(status_code=502, detail="Google Places details error")
    return r.json()


def _normalize_reviews(p: dict):
    reviews = []
    for rv in p.get("reviews", []):
        author = rv.get("authorAttribution") or {}
        text = rv.get("text") or rv.get("originalText") or {}
        reviews.append({
            "author_name": author.get("displayName", "Utilisateur Google"),
            "author_photo": author.get("photoUri"),
            "author_uri": author.get("uri"),
            "rating": rv.get("rating"),
            "text": text.get("text", ""),
            "relative_time": rv.get("relativePublishTimeDescription"),
            "google_maps_uri": rv.get("googleMapsUri"),
        })
    return {
        "place_id": p.get("id"),
        "business_name": (p.get("displayName") or {}).get("text"),
        "rating": p.get("rating"),
        "total_ratings": p.get("userRatingCount", 0),
        "google_maps_uri": p.get("googleMapsUri"),
        "reviews": reviews,
    }


@api_router.get("/google-reviews")
async def get_google_reviews(refresh: int = 0):
    """Google Business reviews. Live via Places API if a key is set, else manual reviews from DB."""
    # 1) Live via Places API (New)
    if GOOGLE_PLACES_API_KEY:
        now = time.time()
        if not refresh and _reviews_cache["data"] is not None and (now - _reviews_cache["ts"] < REVIEWS_CACHE_TTL):
            return {"configured": True, "source": "live", "cached": True, **_reviews_cache["data"]}
        try:
            place_id = await _resolve_place_id()
            details = await _fetch_place_details(place_id)
            data = _normalize_reviews(details)
            _reviews_cache["data"] = data
            _reviews_cache["ts"] = now
            return {"configured": True, "source": "live", "cached": False, **data}
        except HTTPException:
            if _reviews_cache["data"] is not None:
                return {"configured": True, "source": "live", "cached": True, **_reviews_cache["data"]}
    # 2) Manual reviews stored in DB (real reviews copied from the Google page)
    manual = await db.manual_google_reviews.find_one({"_id": "leomentia"}, {"_id": 0})
    if manual and manual.get("reviews"):
        return {"configured": True, "source": "manual", **manual}
    # 3) Nothing configured yet
    return {"configured": False, "reviews": []}


@api_router.post("/manual-reviews")
async def set_manual_reviews(payload: dict, _: dict = Depends(get_admin)):
    """Store real Google reviews copied from the business page (used when no API key)."""
    reviews = payload.get("reviews", [])
    doc = {
        "rating": payload.get("rating", 5.0),
        "total_ratings": payload.get("total_ratings", len(reviews)),
        "google_maps_uri": payload.get("google_maps_uri", ""),
        "reviews": reviews,
    }
    await db.manual_google_reviews.update_one({"_id": "leomentia"}, {"$set": doc}, upsert=True)
    return {"message": "Manual reviews saved", "count": len(reviews)}


# Seed data endpoint (for initial setup)
@api_router.post("/seed")
async def seed_data(_: dict = Depends(get_admin)):
    # Check if already seeded
    existing = await db.testimonials.find_one()
    if existing:
        return {"message": "Data already seeded"}
    
    # Seed testimonials
    testimonials = [
        {
            "id": str(uuid.uuid4()),
            "couple_names": "Marie & Thomas",
            "wedding_date": "Juin 2024",
            "content": "Virginie nous a permis de vivre notre mariage sans stress. Tout était parfaitement organisé, chaque détail avait été pensé. Nous avons pu profiter pleinement de notre journée grâce à elle.",
            "rating": 5,
            "image_url": "/images/author-virginie.webp",
            "is_featured": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "couple_names": "Sophie & Pierre",
            "wedding_date": "Septembre 2024",
            "content": "Une organisation impeccable du début à la fin. Virginie a su comprendre nos attentes et créer un mariage qui nous ressemblait vraiment. Son professionnalisme et sa bienveillance ont fait toute la différence.",
            "rating": 5,
            "image_url": "/images/wedding-planner-valenciennes.webp",
            "is_featured": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "couple_names": "Émilie & Lucas",
            "wedding_date": "Mai 2024",
            "content": "Nous étions débordés par notre travail et l'organisation nous semblait impossible. Virginie a pris les rênes avec une efficacité remarquable. Le jour J, tout s'est déroulé comme dans un rêve.",
            "rating": 5,
            "image_url": "/images/blog-organiser.webp",
            "is_featured": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    ]
    
    await db.testimonials.insert_many(testimonials)
    
    # Seed blog posts
    blog_posts = [
        {
            "id": str(uuid.uuid4()),
            "title": "Comment organiser son mariage sans stress",
            "slug": "organiser-mariage-sans-stress",
            "excerpt": "Découvrez les secrets d'une organisation sereine pour vivre pleinement le plus beau jour de votre vie.",
            "content": """<h2>L'organisation d'un mariage peut sembler intimidante</h2>
<p>Entre le choix du lieu, des prestataires, la gestion du budget et la coordination de tous les détails, il est facile de se sentir submergé. Voici mes conseils pour une organisation zen.</p>

<h3>1. Commencez tôt</h3>
<p>Idéalement, commencez à planifier 12 à 18 mois avant la date souhaitée. Cela vous laisse le temps de comparer les prestataires et de négocier les meilleurs tarifs.</p>

<h3>2. Établissez un budget réaliste</h3>
<p>Définissez clairement votre budget global et répartissez-le entre les différents postes : lieu, traiteur, décoration, photographe, etc.</p>

<h3>3. Faites-vous accompagner</h3>
<p>Un wedding planner peut vous faire gagner un temps précieux et vous éviter bien des erreurs. C'est un investissement qui vaut la peine.</p>""",
            "image_url": "/images/blog-organiser.webp",
            "category": "Organisation",
            "author": "Virginie",
            "is_published": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Combien coûte un wedding planner ?",
            "slug": "cout-wedding-planner",
            "excerpt": "Investir dans un wedding planner est-il rentable ? Décryptage des tarifs et de la valeur ajoutée.",
            "content": """<h2>Un investissement qui a du sens</h2>
<p>Beaucoup de couples hésitent à faire appel à un wedding planner par peur du coût. Pourtant, cet investissement peut s'avérer très rentable.</p>

<h3>Les différentes formules</h3>
<p>Les tarifs varient selon le niveau d'accompagnement choisi :</p>
<ul>
<li><strong>Organisation complète :</strong> entre 4000€ et 8000€</li>
<li><strong>Organisation partielle :</strong> entre 2500€ et 4000€</li>
<li><strong>Coordination jour J :</strong> entre 1000€ et 2000€</li>
</ul>

<h3>Ce que vous gagnez</h3>
<p>Au-delà du temps économisé, un wedding planner vous fait bénéficier de son réseau de prestataires, de tarifs négociés et de son expertise pour éviter les erreurs coûteuses.</p>""",
            "image_url": "/images/blog-cout.webp",
            "category": "Budget",
            "author": "Virginie",
            "is_published": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Les 10 erreurs à éviter pour son mariage",
            "slug": "erreurs-eviter-mariage",
            "excerpt": "Évitez ces pièges classiques pour un mariage réussi et sans accroc.",
            "content": """<h2>Apprenez des erreurs des autres</h2>
<p>Après avoir accompagné de nombreux couples, voici les erreurs les plus fréquentes à éviter.</p>

<h3>1. Ne pas définir de budget clair</h3>
<p>Sans budget défini, les dépenses peuvent vite déraper et créer du stress.</p>

<h3>2. Inviter trop de monde</h3>
<p>Plus d'invités = plus de coûts. Privilégiez la qualité à la quantité.</p>

<h3>3. Négliger le timing</h3>
<p>Un planning mal géré le jour J peut gâcher les meilleurs moments.</p>

<h3>4. Oublier le plan B météo</h3>
<p>Même en été, prévoyez toujours une solution de repli en cas de mauvais temps.</p>

<h3>5. Sous-estimer la fatigue</h3>
<p>Les derniers jours avant le mariage sont intenses. Gardez de l'énergie pour le jour J !</p>""",
            "image_url": "/images/showcase.webp",
            "category": "Conseils",
            "author": "Virginie",
            "is_published": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    ]
    
    await db.blog_posts.insert_many(blog_posts)
    
    # Seed gallery with user's photos and stock photos
    gallery_items = [
        {
            "id": str(uuid.uuid4()),
            "title": "Décoration de table élégante",
            "description": "Une table magnifiquement dressée pour un événement",
            "image_url": "/images/service-complete.webp",
            "category": "Décoration",
            "is_featured": True,
            "order": 1,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Baptême de Léo",
            "description": "Moment de célébration familiale",
            "image_url": "/images/service-partial.webp",
            "category": "Événements",
            "is_featured": True,
            "order": 2,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Mariage romantique",
            "description": "Couple heureux lors de leur union",
            "image_url": "/images/author-virginie.webp",
            "category": "Mariages",
            "is_featured": True,
            "order": 3,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Les mariés",
            "description": "Un moment de bonheur capturé",
            "image_url": "/images/showcase.webp",
            "category": "Mariages",
            "is_featured": True,
            "order": 4,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Décoration lumineuse",
            "description": "Ambiance chaleureuse et intimiste",
            "image_url": "/images/cta-background.webp",
            "category": "Décoration",
            "is_featured": True,
            "order": 5,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Table de réception",
            "description": "Art de la table raffiné",
            "image_url": "/images/service-coordination.webp",
            "category": "Décoration",
            "is_featured": False,
            "order": 6,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    ]
    
    await db.gallery.insert_many(gallery_items)
    
    return {"message": "Data seeded successfully"}

@api_router.post("/seed-real-wedding")
async def seed_real_wedding(_: dict = Depends(get_admin)):
    """Idempotent example 'real wedding' post (by slug) so the format is visible."""
    slug = "mariage-marie-et-alex"
    ids = [
        "16lEJw1TdJvb6sUBhsX0qM-OZLlRKkjZH",  # entrée de salle
        "1z3GBtqKNcmXLGNGU1UwHkyHI-KqbBfsD",  # mariés célébration
        "1yMEBvlmgt9lTYuK20Q4GErDcPE0mkYFq",  # bouquet mariée
        "1IYERsW0V_4SpYYUYHv9Q_O3TTtk86clG",  # décoration table
        "1NLsCagTbEp-4CtFaWexfTKL2BjwzwX5_",  # first look
        "1SizRqEVxJakiODw8Sau424Ysp0lW-K6-",  # ouverture de bal
        "151syY4WxwDbCrsCTkN6xAWZX1FZ6ZQ2m",  # table champêtre
        "18u3S2YaVbQEm-D0E7uXYeVLnjsHZAFUX",  # panneau accueil
    ]
    gallery = [f"https://drive.google.com/thumbnail?id={i}&sz=w2000" for i in ids]
    doc = {
        "id": str(uuid.uuid4()),
        "title": "Le mariage champêtre chic de Marie & Alex",
        "slug": slug,
        "excerpt": "Un mariage tout en douceur, entre pampa, roses poudrées et lumière dorée. "
                   "Retour sur une journée pensée dans les moindres détails.",
        "content": (
            "<p>Quand Marie et Alex m'ont contactée, ils rêvaient d'un mariage chaleureux, "
            "élégant mais sans chichis, où chaque invité se sentirait comme à la maison. "
            "Nous avons imaginé ensemble une ambiance champêtre chic : pampa, roses poudrées, "
            "bougies et vaisselle raffinée sous les voûtes de brique d'un lieu plein de caractère.</p>"
            "<h3>Une scénographie sur-mesure</h3>"
            "<p>De l'arche fleurie de la cérémonie à la mise en lumière du dîner, chaque espace a "
            "été scénographié pour raconter leur histoire. Le fil rouge : la délicatesse.</p>"
            "<h3>Le jour J, sans stress</h3>"
            "<p>Le jour J, mon équipe et moi avons coordonné l'ensemble des prestataires pour que "
            "Marie et Alex n'aient qu'une chose à faire : profiter, pleinement.</p>"
        ),
        "image_url": gallery[0],
        "category": "Mariage réel",
        "author": "Virginie",
        "is_published": True,
        "post_type": "real_wedding",
        "couple_names": "Marie & Alex",
        "location": "Hauts-de-France",
        "venue": "Domaine en briques",
        "event_date": "Septembre 2024",
        "prestations": [
            "Recherche & négociation du lieu",
            "Scénographie florale sur-mesure",
            "Coordination des prestataires",
            "Art de la table & décoration",
            "Coordination du jour J",
        ],
        "gallery_images": gallery,
        "drive_folder_id": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.blog_posts.update_one({"slug": slug}, {"$set": doc}, upsert=True)
    return {"message": "Real wedding example seeded", "slug": slug}



# ============== QUESTIONNAIRE REMINDER ==============

def _bearer_ok(request: Request, secret: str) -> bool:
    auth = request.headers.get("Authorization", "")
    return auth.startswith("Bearer ") and hmac.compare_digest(auth[7:].encode(), secret.encode())


def _reminder_html(first_name: str) -> str:
    return f"""
            <div style="font-family: 'Georgia', 'Times New Roman', serif; max-width: 600px; margin: 0 auto; background: #FFFCF8; padding: 40px 32px; color: #3d211a;">
                <p style="text-align: center; letter-spacing: 4px; text-transform: uppercase; font-size: 12px; color: #99824d; font-family: Arial, sans-serif; margin-bottom: 24px;">
                    Léomentia Event
                </p>
                <p style="font-size: 16px; line-height: 1.7;">Bonjour {escape(first_name)},</p>
                <p style="font-size: 16px; line-height: 1.7;">
                    Je reviens vers vous avec un petit rappel en douceur : pour que notre échange soit le plus riche possible, pensez à remplir mon court questionnaire. Il ne vous prendra que quelques minutes et me permettra de découvrir votre projet (date, lieu, nombre d'invités, envies…) avant notre appel.
                </p>
                <div style="text-align: center; margin: 32px 0;">
                    <a href="{QUESTIONNAIRE_URL}" target="_blank" style="display: inline-block; background: #99824d; color: #ffffff; font-family: Arial, sans-serif; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; padding: 14px 28px; border-radius: 4px;">
                        Remplir le questionnaire
                    </a>
                    <p style="font-family: Arial, sans-serif; font-size: 12px; color: #99824d; margin: 16px 0 0;">
                        Si le bouton ne fonctionne pas : <a href="{QUESTIONNAIRE_URL}" style="color: #99824d;">{QUESTIONNAIRE_URL}</a>
                    </p>
                </div>
                <p style="font-size: 16px; line-height: 1.7;">
                    Si vous l'avez rempli entre-temps, merci beaucoup ! Vous pouvez ignorer ce message.
                </p>
                <p style="font-size: 16px; line-height: 1.7; margin-top: 28px;">À très bientôt,</p>
                <p style="font-family: 'Georgia', serif; font-size: 22px; color: #99824d; margin-top: 4px;">Virginie</p>
                <hr style="border: none; border-top: 1px solid #e6ddcf; margin: 32px 0 16px;" />
                <p style="text-align: center; font-size: 12px; color: #99824d; font-family: Arial, sans-serif;">
                    Léomentia Event — Wedding Planner &amp; Designer
                </p>
            </div>
            """


async def send_due_reminders() -> int:
    now = datetime.now(timezone.utc)
    due = await db.contacts.find({
        "reminder_due_at": {"$lte": now.isoformat()},
        "reminder_sent": False,
        "questionnaire_completed": False,
    }, {"_id": 0}).to_list(200)
    sent = 0
    for c in due:
        email = c["email"].lower()
        if await db.questionnaire_responses.find_one({"email": email}):
            await db.contacts.update_many({"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}, {"$set": {"questionnaire_completed": True}})
            continue
        # Claim first so overlapping runs never double-send.
        claim = await db.contacts.update_one({"id": c["id"], "reminder_sent": False}, {"$set": {"reminder_sent": True}})
        if not claim.modified_count:
            continue
        first_name = (c.get("name") or "").split(" ")[0]
        ok = await send_brevo_email(
            to_email=c["email"], to_name=c.get("name", ""),
            subject="Léomentia Event \u2728 Un petit questionnaire pour préparer notre échange",
            html_content=_reminder_html(first_name),
            reply_to={"email": RECIPIENT_EMAIL, "name": "Virginie - Léomentia Event"},
        )
        attempts = c.get("reminder_attempts", 0) + 1
        update = {"reminder_attempts": attempts}
        if ok:
            update["reminder_sent_at"] = datetime.now(timezone.utc).isoformat()
            sent += 1
        elif attempts < 3:
            update["reminder_sent"] = False
        await db.contacts.update_one({"id": c["id"]}, {"$set": update})
    if due:
        logger.info(f"Questionnaire reminders: {sent} sent / {len(due)} due")
    return sent


_reminder_tasks = set()


@api_router.post("/cron/questionnaire-reminders")
async def cron_questionnaire_reminders(request: Request):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not _bearer_ok(request, os.environ['WEBHOOK_CRON_SECRET']):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        envelope = await request.json()
    except Exception:
        envelope = {}
    if not isinstance(envelope, dict):
        raise HTTPException(status_code=400, detail="Invalid body")
    run_id = request.headers.get("X-Webhook-Id") or envelope.get("run_id") or str(uuid.uuid4())
    try:
        await db.cron_runs.insert_one({"_id": run_id, "at": datetime.now(timezone.utc).isoformat()})
    except Exception:
        return {"status": "duplicate"}
    task = asyncio.create_task(send_due_reminders())
    _reminder_tasks.add(task)
    task.add_done_callback(_reminder_tasks.discard)
    return {"status": "accepted"}


class QuestionnaireSubmission(BaseModel):
    email: EmailStr


@api_router.post("/questionnaire/webhook")
async def questionnaire_webhook(data: QuestionnaireSubmission, request: Request):
    secret = request.headers.get("X-Form-Secret", "")
    if not hmac.compare_digest(secret.encode(), os.environ['FORM_WEBHOOK_SECRET'].encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")
    email = data.email.lower()
    await db.questionnaire_responses.update_one(
        {"email": email}, {"$set": {"email": email, "at": datetime.now(timezone.utc).isoformat()}}, upsert=True
    )
    res = await db.contacts.update_many(
        {"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}, {"$set": {"questionnaire_completed": True}}
    )
    return {"ok": True, "matched": res.matched_count}


@api_router.get("/admin/questionnaire-script")
async def questionnaire_script(_: dict = Depends(get_admin)):
    site = os.environ['SITE_URL'].rstrip('/')
    secret = os.environ['FORM_WEBHOOK_SECRET']
    script = f"""const WEBHOOK_URL = '{site}/api/questionnaire/webhook';
const SECRET = '{secret}';

function onFormSubmit(e) {{
  const response = e.response;
  let email = response.getRespondentEmail();
  if (!email) {{
    const items = response.getItemResponses();
    for (let i = 0; i < items.length; i++) {{
      const value = String(items[i].getResponse() || '').trim();
      if (/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) {{ email = value; break; }}
    }}
  }}
  if (!email) return;
  UrlFetchApp.fetch(WEBHOOK_URL, {{
    method: 'post',
    contentType: 'application/json',
    headers: {{ 'X-Form-Secret': SECRET }},
    payload: JSON.stringify({{ email: email }}),
    muteHttpExceptions: true,
  }});
}}
"""
    stats = {
        "pending": await db.contacts.count_documents({"reminder_sent": False, "questionnaire_completed": False}),
        "completed": await db.contacts.count_documents({"questionnaire_completed": True}),
        "reminded": await db.contacts.count_documents({"reminder_sent_at": {"$exists": True}}),
        "responses": await db.questionnaire_responses.count_documents({}),
    }
    return {"script": script, "stats": stats}

# Include the router in the main app
app.include_router(api_router)
app.include_router(admin_router)
app.include_router(admin_public_router)


@app.on_event("startup")
async def startup_seed_admin():
    await seed_admin()
    await import_content_snapshot()


async def import_content_snapshot():
    # Syncs preview content (exported by scripts/export_content.py) once per snapshot version.
    path = ROOT_DIR / 'content_snapshot.json'
    if not path.exists():
        return
    raw = path.read_bytes()
    version = hashlib.sha256(raw).hexdigest()
    if (await db.settings.find_one({"_id": "content_snapshot"}) or {}).get("version") == version:
        return
    data = json.loads(raw)
    posts = data.get("blog_posts", [])
    claimed = [p["showcase_hotspot"] for p in posts if p.get("showcase_hotspot")]
    slugs = [p["slug"] for p in posts]
    if claimed:
        await db.blog_posts.update_many(
            {"showcase_hotspot": {"$in": claimed}, "slug": {"$nin": slugs}}, {"$set": {"showcase_hotspot": None}}
        )
    for p in posts:
        await db.blog_posts.replace_one({"slug": p["slug"]}, p, upsert=True)
    for c in data.get("album_covers", []):
        await db.album_covers.replace_one({"album_id": c["album_id"]}, c, upsert=True)
    if data.get("album_order"):
        await db.settings.update_one({"_id": "album_order"}, {"$set": {"ids": data["album_order"]}}, upsert=True)
    await db.settings.update_one(
        {"_id": "content_snapshot"},
        {"$set": {"version": version, "imported_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    logger.info(f"Content snapshot imported: {len(posts)} posts, {len(data.get('album_covers', []))} covers")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
