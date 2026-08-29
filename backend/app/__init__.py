from __future__ import annotations

import os
from pathlib import Path

from flask import Flask

from app.db import init_engine, remove_session
from app.routes import api


def create_app(config: dict | None = None) -> Flask:
    app = Flask(__name__)
    default_db = Path(__file__).resolve().parents[1] / "pulse.db"
    app.config.from_mapping(
        DATABASE_URL=os.environ.get("DATABASE_URL", f"sqlite:///{default_db}"),
        JSON_SORT_KEYS=False,
    )
    if config:
        app.config.update(config)

    init_engine(app.config["DATABASE_URL"])
    app.teardown_appcontext(remove_session)
    app.register_blueprint(api)
    return app
