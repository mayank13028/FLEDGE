import os
import secrets

os.environ.setdefault("AI_MODULE_API_KEY", secrets.token_urlsafe(32))
