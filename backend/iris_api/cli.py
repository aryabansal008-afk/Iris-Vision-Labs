import argparse

from iris_api.core.config import get_settings
from iris_api.database.engine import get_engine
from iris_api.database.session import SessionLocal
from iris_api.modules.auth.seed import seed_demo_account
from iris_api.modules.monitor.seed import seed_demo_history


def main() -> None:
    parser = argparse.ArgumentParser(prog="iris-backend")
    parser.add_argument("command", choices=["seed-demo-account", "seed-demo-history"])
    args = parser.parse_args()
    if args.command == "seed-demo-account":
        with SessionLocal(bind=get_engine()) as db:
            user = seed_demo_account(db, get_settings())
        print(f"Seeded configured demo account: {user.username} ({user.id})")
    elif args.command == "seed-demo-history":
        with SessionLocal(bind=get_engine()) as db:
            user_id, count = seed_demo_history(db, get_settings())
        print(f"Seeded {count} synthetic workflow examples for demo user {user_id}")


if __name__ == "__main__":
    main()
