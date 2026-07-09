"""
rag_engine.py
=============
Clinical retrieval engine utilizing local sentence embeddings (all-MiniLM-L6-v2)
and a local persistent ChromaDB collection.
"""

from __future__ import annotations

import os
import sys
from typing import Any

# Try-except safety block for required vector space dependencies
try:
    import chromadb
except ImportError:
    print(
        "\n[ERROR] The 'chromadb' package is missing in this environment.\n"
        "Please install it using:\n"
        "    pip install chromadb\n"
    )
    sys.exit(1)

try:
    from sentence_transformers import SentenceTransformer
except ImportError:
    print(
        "\n[ERROR] The 'sentence-transformers' package is missing in this environment.\n"
        "Please install it using:\n"
        "    pip install sentence-transformers\n"
    )
    sys.exit(1)


# Dynamic path resolution to raw / vector database assets
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
VECTOR_DB_DIR = os.path.join(_BACKEND_DIR, "data", "vector_db")


class MaternalRAGEngine:
    """
    RAG Ingestion and Query Interface for clinical guidelines,
    maternal vitals benchmarks, and lactation safety references.
    """

    def __init__(self, vector_db_dir: str = VECTOR_DB_DIR):
        self.vector_db_dir = vector_db_dir
        
        # Load embedding model
        model_name = "sentence-transformers/all-MiniLM-L6-v2"
        try:
            self.model = SentenceTransformer(model_name)
        except Exception as e:
            print(f"[ERROR] Failed to load embedding model {model_name}: {e}")
            raise

        # Initialize ChromaDB persistent client connection
        try:
            self.client = chromadb.PersistentClient(path=self.vector_db_dir)
            self.collection = self.client.get_collection(name="maternal_knowledge_store")
        except Exception as e:
            print(
                f"[ERROR] ChromaDB collection initialization failed at {self.vector_db_dir}.\n"
                f"Ensure the database exists and has been pre-populated.\n"
                f"Details: {e}"
            )
            self.collection = None

    def retrieve_clinical_context(
        self, user_query: str, max_results: int = 2
    ) -> list[dict[str, Any]]:
        """
        Encode the user query, search the persistent vector DB collection,
        and retrieve matching document snippets and their associated metadata.
        """
        if not self.collection:
            print("[WARN] ChromaDB collection is not initialized. Returning empty context.")
            return []

        # Generate 384-dimensional dense float vector
        query_vector = self.model.encode(user_query).tolist()

        # Query local vector store
        try:
            results = self.collection.query(
                query_embeddings=[query_vector],
                n_results=max_results
            )
        except Exception as e:
            print(f"[ERROR] Vector collection query failed: {e}")
            return []

        context_list: list[dict[str, Any]] = []
        if results and "documents" in results and results["documents"]:
            docs = results["documents"][0]
            metas = results["metadatas"][0] if "metadatas" in results and results["metadatas"] else [{}] * len(docs)
            ids = results["ids"][0] if "ids" in results and results["ids"] else [""] * len(docs)
            
            for idx in range(len(docs)):
                context_list.append({
                    "id": ids[idx],
                    "document": docs[idx],
                    "metadata": metas[idx]
                })

        return context_list

    def generate_grounded_prompt(self, user_query: str) -> dict[str, Any]:
        """
        Retrieves matching clinical snippets and wraps them inside a strict,
        medical-grade system instruction prompt grounding an LLM to answer
        using only the provided facts.
        """
        snippets = self.retrieve_clinical_context(user_query)

        evidence_blocks = []
        source_citations = []

        for item in snippets:
            evidence_blocks.append(f"--- CLINICAL REFERENCE BLOCK ({item['id']}) ---\n{item['document']}")
            source_citations.append(item["metadata"])

        evidence_text = "\n\n".join(evidence_blocks)

        system_prompt = (
            "You are a medical-grade AI clinical assistant acting as a strict grounded answering engine.\n"
            "Below is a bracket of clinical reference facts retrieved from the HeraLink Knowledge Base.\n"
            "Your instructions are absolute:\n"
            "1. Answer the user query using ONLY the facts explicitly stated in the clinical evidence section below.\n"
            "2. If the query cannot be fully answered by the provided facts, state clearly: "
            "'I do not have sufficient clinical guidelines to answer that query.'\n"
            "3. Do not assume, extrapolate, or bring in external medical knowledge.\n\n"
            f"[CLINICAL EVIDENCE START]\n{evidence_text}\n[CLINICAL EVIDENCE END]\n\n"
            f"User Query: {user_query}\n"
            "Response:"
        )

        return {
            "query": user_query,
            "grounded_prompt_payload": system_prompt,
            "source_citations": source_citations
        }
