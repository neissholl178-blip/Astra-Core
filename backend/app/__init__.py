from flask import Flask
from flask_cors import CORS
from app.config import Config
from app.models import db


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    CORS(app)
    db.init_app(app)

    from app.routes.pool import pool_bp
    from app.routes.goals import goals_bp
    from app.routes.stars import stars_bp

    app.register_blueprint(pool_bp)
    app.register_blueprint(goals_bp)
    app.register_blueprint(stars_bp)

    with app.app_context():
        db.create_all()

    return app
