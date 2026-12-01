import pickle
import os
import sys

# Path lel model
model_path = os.path.join("apps", "catalog", "services", "recommender_model.pkl")

if not os.path.exists(model_path):
    print(f"Error: Model file NOT FOUND at {model_path}")
    sys.exit(1)

print("--- [PEEK INSIDE AI BRAIN] ---")
print("Loading model file...")

with open(model_path, 'rb') as f:
    data = pickle.load(f)

print("\n--- Metadata ---")
print(f"AI Algorithm    : {data.get('model_name', 'N/A')}")
print(f"Items Mapped    : {len(data['id_mapping'])} equipments")

print("\n--- Math Properties ---")
matrix = data['embeddings']
print(f"Embedding Matrix: {matrix.shape}")
print(f"Concept Density : {matrix.shape[1]} Latent dimensions (LSA Features)")

print("\n--- Component Types ---")
print(f"Vectorizer      : {type(data['vectorizer']).__name__}")
print(f"Decomposition   : {type(data['svd']).__name__}")

print("\n--- Simple Preview (First Item) ---")
first_item_id = data['id_mapping'][0]
first_item_vec = data['embeddings'][0]
print(f"First equipment ID: {first_item_id}")
print(f"Vector (Sneak peek): {first_item_vec[:5]}... (50 dimensions total)")

print("\n--- [DONE] ---")
