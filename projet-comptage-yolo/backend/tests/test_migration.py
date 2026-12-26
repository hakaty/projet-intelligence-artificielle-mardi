"""Une base créée par l'ancienne version de l'API doit être mise à jour au démarrage."""
import sqlite3

from sqlalchemy import create_engine, inspect

from app import db


def test_migration_ancienne_base(tmp_path, monkeypatch):
    chemin = tmp_path / "ancienne.db"
    with sqlite3.connect(chemin) as conn:  # schéma de la version précédente
        conn.executescript(
            """
            CREATE TABLE users (id INTEGER PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE,
                hashed_password VARCHAR(255) NOT NULL, role VARCHAR(20) NOT NULL,
                disabled BOOLEAN NOT NULL, created_at DATETIME NOT NULL);
            INSERT INTO users VALUES (1, 'ancien@exemple.ma', 'x', 'user', 1, '2026-12-20');
            CREATE TABLE count_results (id INTEGER PRIMARY KEY, job_id VARCHAR NOT NULL UNIQUE,
                total INTEGER NOT NULL, by_class VARCHAR(1000) NOT NULL,
                by_direction VARCHAR(1000) NOT NULL);
            """
        )
    moteur = create_engine(f"sqlite:///{chemin}")
    monkeypatch.setattr(db, "engine", moteur)
    monkeypatch.setattr(db, "DB_PATH", chemin)

    db.init_db()

    users = {c["name"] for c in inspect(moteur).get_columns("users")}
    resultats = {c["name"] for c in inspect(moteur).get_columns("count_results")}
    assert "active" in users and "disabled" not in users
    assert {"extras", "annotated_path"} <= resultats
    with moteur.begin() as conn:  # l'ancien compte désactivé le reste
        assert conn.exec_driver_sql("SELECT active FROM users WHERE id = 1").scalar() == 0
        conn.exec_driver_sql(  # créer un compte ne plante plus
            "INSERT INTO users (email, hashed_password, role, active, created_at) "
            "VALUES ('nouveau@exemple.ma', 'x', 'user', 1, '2026-12-26')"
        )
