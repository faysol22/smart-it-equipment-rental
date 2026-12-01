# 🧠 Guide Technique AI El-K-m-el (Version Soutenance PFE)

Hatha el guide fih el "De-t-a-ils" el kol mtaa el system AI elli b-ni-ne-hou. El k-t-ib-a b'el **Tounsi** bech t-fhem el "Logic", ama el **Mots-clés** khalline-hom b'el **Français** bech t-esta'm-el-hom dodd el jury.

---

## 🏗️ 1. L’Architecture mtaa el System (Espace Latent)

El khedma mte'na t-t-sam-ma **Latent Semantic Analysis (LSA)**.

*   **El Logic** : Ma-nesta'm-lou-ich simple keywords. Nesta'm-lou el **"Vector Space Model"**. 
*   **Dimensionality Reduction** : Nesta'm-lou el **TruncatedSVD** (Singular Value Decomposition). Hathi el "Machine" elli t-farkass f'el ma'ân-i el m-khof-fi-ya bin el equipments.
*   **Similarity Metric** : Nesta'm-lou el **Cosine Similarity**. Hiya el mist-r-a elli n-qisou bi-ha el similarity bin el "User Profile" w el "Equipment Vector".

---

## 🛠️ 2. El Libraries elli s-t-am'ne-hom (Technical Stack)

| Mot-clé (Français) | Tefsir b'el Tounsi |
| :--- | :--- |
| **Scikit-Learn** | Hathi a-ham library f'el AI. Fiha el "Classifiers" w el "Vectorizers". Hiya elli ta'm-el el khedma el th-qi-la kol. |
| **TF-IDF Vectorizer** | (Term Frequency - Inverse Document Frequency). Hatha i-hez el Teks (Description) w i-radd-ou "Poids" mathématique. I-bay-yen anou k-l-am aham mel okhrin. |
| **Truncated SVD** | Hathi hiya el "Moteur AI". Ta'mel Matrix Factorization bech n-khar-jou el **"Latent Features"** (el hwayej el sémantique elli ma-tchouf-houm-ich el ain). |
| **Pickle** | Library ta'm-el "Serialization". Nesta'm-lou-ha bech n-saj-lou el model m'meryal f'el disque (fichier .pkl). |

---

## 🚀 3. Scenario Technique : Kifech t-s-sir el Recommendation ?

### Étape 1 : Phase d'Entraînement ([train_recommender.py](file:///c:/Users/MSI/Desktop/pfe-main/backend/scripts/train_recommender.py))
1.  **Data Ingestion** : N-jibou el 110 items mel Base de Données.
2.  **Preprocessing** : N-nadhmou el klem (Nom + Categorie + Description).
3.  **Vectorization** : El `TfidfVectorizer` i-khar-raj Matrix kbiira (Sparse Matrix).
4.  **Concept Extraction** : El `TruncatedSVD` i-fas-sakh el "Bruit" (el klem elli ma-andouch ma'na) w y-khalli ken el 50 **Principal Components**. 
5.  **Persistence** : N-saj-lou kol chay f'el `recommender_model.pkl`.

### Étape 2 : Inférence en Temps Réel ([semantic_recommendation.py](file:///c:/Users/MSI/Desktop/pfe-main/backend/apps/catalog/services/semantic_recommendation.py))
1.  **Singleton Loading** : El model y-t-habel marra wahda f'el RAM (Mémoire) bech y-abda s-ri'a (Optimization).
2.  **User Profiling** : N-choufou el user chniya "louè". Itha louè barcha "Servers", el Vecteur mteou y-mchi l'el zone "Infrastructure" f'el Latent Space.
3.  **Matching** : N-qisou el "Distance Angle" (Cosine Similarity) bin el User w el Katalog.
4.  **Filtering** : N-na-hi-ou el hwayej elli el user "deja chof-hom" bech dima ya'tih jdid.

---

## 🎓 4. V-o-c-a-b-u-l-a-i-r-e Pro lel Soutenance (Mots-clés)

Itha tas'lek el jury, esta'mel hadhouma s-hi-ha :

*   **Système de Recommandation Hybride** : (Kî nakh-d-mou sémantique + interactions).
*   **Filtrage Basé sur le Contenu (Content-Based)** : Khater el AI mte'na i-qaren f'el "Description" mtaa el hwayej.
*   **Espace Latent (Latent Space)** : El blassa (Matrix) fin el AI i-nadhem f'el equipments sémantiquement.
*   **Embeddings** : Hiya el "Signature" mathématique mtaa el equipment.
*   **Inférence** : El khedma elli ta'm-el-ha el AI bech ta'tik natija f'el blassa.
*   **Froid (Cold Start)** : El mochkla kî user jdiid ma-andouch historique (Houni nesta'm-lou el Popular Items fallback).

---

## 💡 Remarque d'Expert (Pour briller) :
*"On a utilisé une approche de **Décomposition en Valeurs Singulières (SVD)** pour traiter la sparsité des données textuelles. Cela nous permet d'avoir des recommandations beaucoup plus fines qu'une simple recherche par mots-clés, car le modèle capture le contexte technique de chaque équipement."*

---
*Guide Technical m'nadhem 100% b'el Tounsi pour PFE.*
