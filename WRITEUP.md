# What Failed and Why — RAG Answer Quality Lab

Evaluation across **24 documents** and **28 questions** (22 answerable, 6 unanswerable) in [Backend/RESULTS.md](Backend/RESULTS.md) surfaced three distinct failure modes in our TF-IDF retrieval + extractive generation pipeline.

## 1. Summary of Results

At threshold `0.00`:
- **Hit@1**: `81.8%` | **Hit@3**: `95.5%` | **MRR@3**: `0.879`
- **Answer accuracy**: `81.8%` | **Correct abstentions**: `1/6` | **False abstentions**: `0/22`
- **Faithfulness**: `1.000`

Raising the score threshold from `0.00` to `0.10` improves **correct abstentions** from `1/6` to `4/6`, but causes **false abstentions** to rise from `0/22` to `4/22` (and `17/22` at `0.20`), dropping answer accuracy from `81.8%` to `68.2%` (and `22.7%` at `0.20`).

---

## 2. Failure Mode 1: Lexical Gap on Paraphrased Queries

**What failed:** Four answerable questions missed at rank 1 at threshold `0.00` (three were still found in the top 3; one missed top 3 entirely):
1. *"How can I stop my network from learning the training examples by heart?"* → Retrieved `fine_tuning.md` (`0.127`) ahead of `overfitting.md` (rank 2).
2. *"How do I make a chatbot's replies less random?"* → Retrieved `decision_trees.md` (`0.102`) ahead of `temperature.md` (rank 3).
3. *"Why does my bot make things up?"* → Missed `hallucination.md` in top 3 (retrieved `temperature.md`, `faithfulness.md`, `gradient_descent.md`, top score `0.109`).
4. *"How do I teach a model my company's writing style?"* → Retrieved `prompt_engineering.md` (`0.070`) ahead of `fine_tuning.md` (rank 2).

**Why:** `TfidfVectorizer(stop_words="english", ngram_range=(1, 2))` relies on exact surface-token overlap. Colloquial phrasing (*"learning by heart"*, *"less random"*, *"make things up"*) does not share exact n-grams with technical terms (*"overfitting"*, *"temperature"*, *"hallucination"*).

**How to fix:** Use dense semantic embeddings (or hybrid BM25/TF-IDF + dense retrieval with cross-encoder reranking) so paraphrases map to the same neighborhood as domain terminology.

---

## 3. Failure Mode 2: Uncalibrated Similarity Thresholds for Abstention

**What failed:** At threshold `0.00`, `5/6` unanswerable questions were **not** abstained on:
- *"Who won the 2022 FIFA World Cup?"* (`0.052`) and *"What is the capital of Australia?"* (`0.054`) had low scores and are filtered out once the threshold reaches `0.10`.
- *"What is the learning rate used to train GPT-4?"* (`0.135` against `gradient_descent.md`) and *"How much does a vector database cost per month?"* (`0.259` against `vector_database.md`) share strong domain keywords (*"learning rate"*, *"vector database"*) with indexed docs, even though the specific facts are absent.

**Why:** Cosine similarity over TF-IDF measures *topic overlap*, not *answerability*. No single global score threshold can separate `"How much does a vector database cost per month?"` (`0.259`) from legitimate low-overlap questions like `"How do I teach a model my company's writing style?"` (`0.070`).

**How to fix:** Perform **post-retrieval verification** (e.g., an LLM or NLI judge checking whether the retrieved passages actually contain the requested fact) rather than relying solely on a retrieval similarity cutoff.

---

## 4. Failure Mode 3: Lexical Faithfulness Blindness

**What failed:** In the stress test ([Backend/evaluate.py](Backend/evaluate.py#L60-L65)), the false claim *"It can tell that two different words mean the same thing."* scored **`1.000`** against `tfidf.md`, even though it directly contradicts the document.

**Why:** `faithfulness()` in [Backend/rag_lab.py](Backend/rag_lab.py#L41-L47) only computes the fraction of answer tokens present anywhere in the retrieved context (`len(words & context) / len(words)`). Because the contradictory claim reuses words from `tfidf.md` (and `generate_answer()` is extractive), token overlap cannot detect negation, swapped subjects, or semantic contradiction.

**How to fix:** Replace unigram overlap with an **NLI entailment classifier** or **claim-level LLM verification** against the retrieved context.
