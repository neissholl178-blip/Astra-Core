from app import create_app
from seeds.init_data import seed

app = create_app()

with app.app_context():
    seed()

if __name__ == "__main__":
    app.run(debug=True, port=5001)
