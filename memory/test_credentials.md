# Test Credentials

## Admin (espace /admin — journal/blog)
- URL: /admin
- Email: contact@leomentia-event.fr
- Password: Leomentia-DGEKfNwM
- Role: admin (seeded at backend startup from ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env)

## Endpoints
- POST /api/admin/login {email, password} -> {token}  (Bearer token, 12h)
- GET  /api/admin/me
- GET/PUT/DELETE /api/admin/posts[/{id}], PUT /api/admin/posts/{id}/hotspot
- POST /api/admin/generate {instagram_url, topic, hotspot} -> {job_id}; GET /api/admin/jobs/{id}
- Brute force: 5 failed attempts per ip+email => 15 min lockout (429)
