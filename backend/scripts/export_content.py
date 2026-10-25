"""Export preview content (blog posts, album covers/order) to content_snapshot.json for the next deploy."""
import os
import json
import asyncio
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / '.env')


async def main():
    db = AsyncIOMotorClient(os.environ['MONGO_URL'])[os.environ['DB_NAME']]
    snapshot = {
        "blog_posts": await db.blog_posts.find({}, {"_id": 0}).sort("slug", 1).to_list(1000),
        "album_covers": await db.album_covers.find({}, {"_id": 0}).sort("album_id", 1).to_list(1000),
        "album_order": (await db.settings.find_one({"_id": "album_order"}) or {}).get("ids", []),
    }
    out = ROOT / 'content_snapshot.json'
    out.write_text(json.dumps(snapshot, ensure_ascii=False, indent=1, default=str), encoding='utf-8')
    print(f"wrote {out.name}: {len(snapshot['blog_posts'])} posts, {len(snapshot['album_covers'])} covers, {len(snapshot['album_order'])} ordered albums")


asyncio.run(main())
