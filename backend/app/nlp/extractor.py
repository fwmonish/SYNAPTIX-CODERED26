from __future__ import annotations

import hashlib
import re
import time
from collections import defaultdict
from functools import lru_cache
from typing import Iterable

import spacy
from spacy.language import Language
from spacy.tokens import Doc, Span, Token

from app.schemas import (
    EntityMention,
    EntityType,
    ExtractionMethod,
    GraphEdge,
    GraphNode,
    RelationshipCategory,
    RelationshipEvidence,
    SentenceRecord,
    SourceDocument,
    TransformationStageMeta,
)

SPACY_MODEL_NAME = "en_core_web_sm"
MAX_COOCCURRENCE_ENTITIES_PER_SENTENCE = 25

LEADING_ARTICLE_RE = re.compile(r"^(?:the|a|an)\s+", re.IGNORECASE)
TRAILING_POSSESSIVE_RE = re.compile(r"(?:'s|’s)$")
WHITESPACE_RE = re.compile(r"\s+")

IGNORED_SPACY_LABELS = {
    "CARDINAL",
    "DATE",
    "MONEY",
    "ORDINAL",
    "PERCENT",
    "QUANTITY",
    "TIME",
}

GENERIC_STOPWORDS = {
    "it",
    "they",
    "we",
    "he",
    "she",
    "this",
    "that",
    "these",
    "those",
    "there",
    "here",
    "what",
    "which",
    "who",
    "whom",
    "whose",
    "how",
    "many",
    "some",
    "other",
    "another",
    "such",
    "example",
    "way",
    "part",
    "end",
    "result",
    "fact",
    "case",
    "system",
    "systems",
    "idea",
    "ideas",
    "note",
    "notes",
    "sequence",
    "sequences",
    "history",
    "work",
    "research",
    "development",
    "adoption",
    "design",
}

DOMAIN_TECH_KEYWORDS = {
    "analytical engine",
    "cobol",
    "compiler",
    "compiler development",
    "programming language",
    "programming languages",
    "enterprise computing",
    "computing system",
    "computing systems",
    "neural network",
    "neural networks",
    "transformer",
    "knowledge graph",
    "knowledge graphs",
    "software",
    "algorithm",
    "algorithms",
    "python",
    "fastapi",
    "spacy",
    "networkx",
    "react",
    "three.js",
}

DOMAIN_CONCEPT_KEYWORDS = {
    "computer science",
    "artificial intelligence",
    "machine learning",
    "natural language processing",
    "graph theory",
    "business computing",
    "information theory",
    "cryptography",
    "distributed systems",
    "semantic web",
    "data science",
}

ORG_HINTS = re.compile(
    r"\b(?:university|institute|college|corporation|corp|company|inc|ltd|lab|laboratory|laboratories|foundation|agency|organization|organisation|ibm|google|microsoft|openai|mit|cern|darpa)\b",
    re.IGNORECASE,
)
TECH_HINTS = re.compile(
    r"\b(?:engine|compiler|language|software|hardware|protocol|framework|database|algorithm|network|platform|system|model|cobol|python|api|sdk)\b",
    re.IGNORECASE,
)
CONCEPT_HINTS = re.compile(
    r"\b(?:science|intelligence|learning|theory|computing|architecture|analytics|cryptography|processing|mechanics)\b",
    re.IGNORECASE,
)
PLACE_HINTS = re.compile(
    r"\b(?:cambridge|london|paris|berlin|tokyo|bengaluru|india|uk|usa|california|boston|zurich|silicon valley)\b",
    re.IGNORECASE,
)


@lru_cache(maxsize=1)
def get_nlp() -> Language:
    """Load and cache the spaCy English pipeline."""
    return spacy.load(SPACY_MODEL_NAME)


def is_spacy_loaded() -> bool:
    """Return True if the configured spaCy model can be loaded."""
    try:
        get_nlp()
        return True
    except OSError:
        return False


def normalize_surface(raw: str) -> str:
    """Normalize whitespace and trim possessive suffixes / leading articles."""
    cleaned = WHITESPACE_RE.sub(" ", raw.strip(" \t\r\n.,;:!?\"'()[]{}"))
    cleaned = TRAILING_POSSESSIVE_RE.sub("", cleaned).strip()
    cleaned = LEADING_ARTICLE_RE.sub("", cleaned).strip()
    return cleaned


def canonical_key(text: str) -> str:
    """Produce a case-folded canonical deduplication key."""
    return normalize_surface(text).lower()


def stable_entity_id(key: str) -> str:
    """Create a deterministic node ID from a canonical key."""
    slug = re.sub(r"[^a-z0-9]+", "_", key).strip("_")[:28]
    digest = hashlib.sha1(key.encode("utf-8")).hexdigest()[:6]
    return f"ent_{slug or 'item'}_{digest}"


def classify_entity(label: str, spacy_label: str | None = None) -> EntityType:
    """Map spaCy NER tags and domain lexical hints to canonical EntityType."""
    low = label.lower()
    if ORG_HINTS.search(low):
        return "Organisation"
    if low in DOMAIN_TECH_KEYWORDS or TECH_HINTS.search(low):
        return "Technology"
    if low in DOMAIN_CONCEPT_KEYWORDS or CONCEPT_HINTS.search(low):
        return "Concept"
    if PLACE_HINTS.search(low):
        return "Place"
    if spacy_label == "PERSON":
        return "Person"
    if spacy_label == "ORG":
        return "Organisation"
    if spacy_label in {"GPE", "LOC", "FAC"}:
        return "Place"
    if spacy_label == "EVENT":
        return "Event"
    if spacy_label in {"PRODUCT", "WORK_OF_ART", "LANGUAGE"}:
        return "Technology"
    if spacy_label in {"NORP", "LAW"}:
        return "Concept"
    return "Other"


def _choose_display_label(variants: Iterable[str]) -> str:
    """Select the cleanest canonical display form among observed surface variants."""
    candidates = [normalize_surface(v) for v in variants if normalize_surface(v)]
    if not candidates:
        return ""
    # Prefer forms with uppercase initials/acronyms over all-lowercase, and shorter clean forms
    return sorted(
        candidates,
        key=lambda s: (
            0 if any(c.isupper() for c in s) else 1,
            len(s),
            s.lower(),
        ),
    )[0]


def _extract_candidate_spans(doc: Doc) -> list[tuple[int, int, str, str | None]]:
    """Extract (start_token, end_token, surface, spacy_label) candidate spans."""
    candidates: list[tuple[int, int, str, str | None]] = []
    occupied_tokens: set[int] = set()

    # 1. Named entities from spaCy NER
    for ent in doc.ents:
        if ent.label_ in IGNORED_SPACY_LABELS:
            continue
        cleaned = normalize_surface(ent.text)
        if not cleaned or len(cleaned) < 2 or cleaned.lower() in GENERIC_STOPWORDS:
            continue
        candidates.append((ent.start, ent.end, ent.text, ent.label_))
        occupied_tokens.update(range(ent.start, ent.end))

    # 2. Domain multi-word terms / capitalized compounds missed by NER
    lower_doc = doc.text.lower()
    for term in sorted(DOMAIN_TECH_KEYWORDS | DOMAIN_CONCEPT_KEYWORDS, key=len, reverse=True):
        pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
        for match in pattern.finditer(lower_doc):
            span = doc.char_span(match.start(), match.end(), alignment_mode="expand")
            if span is None:
                continue
            if any(i in occupied_tokens for i in range(span.start, span.end)):
                continue
            candidates.append((span.start, span.end, span.text, None))
            occupied_tokens.update(range(span.start, span.end))

    # 3. Noun-chunk proper nouns / acronyms not captured by NER
    for chunk in doc.noun_chunks:
        # Strip leading determiners/pronouns inside noun chunk
        tokens = [t for t in chunk if t.pos_ not in {"DET", "PRON"}]
        if not tokens:
            continue
        start_i, end_i = tokens[0].i, tokens[-1].i + 1
        if any(i in occupied_tokens for i in range(start_i, end_i)):
            continue
        sub = doc[start_i:end_i]
        cleaned = normalize_surface(sub.text)
        if not cleaned or len(cleaned) < 2 or cleaned.lower() in GENERIC_STOPWORDS:
            continue
        has_propn = any(t.pos_ == "PROPN" for t in sub)
        is_acronym = bool(re.fullmatch(r"[A-Z]{2,}[0-9]*", cleaned))
        if has_propn or is_acronym:
            candidates.append((start_i, end_i, sub.text, "PROPN"))
            occupied_tokens.update(range(start_i, end_i))

    candidates.sort(key=lambda item: item[0])
    return candidates


def _find_sentence_for_char(sentences: list[SentenceRecord], start_char: int) -> SentenceRecord:
    for sent in sentences:
        if sent.startChar <= start_char < sent.endChar:
            return sent
    return sentences[-1]


def _trim_span_to_normalized(doc: Doc, start_tok: int, end_tok: int) -> tuple[int, int, str]:
    """Adjust character offsets to exclude leading determiners and trailing possessives."""
    span = doc[start_tok:end_tok]
    text = span.text
    start_char = span.start_char
    end_char = span.end_char

    lead_match = LEADING_ARTICLE_RE.match(text)
    if lead_match:
        start_char += lead_match.end()
        text = text[lead_match.end():]

    poss_match = TRAILING_POSSESSIVE_RE.search(text)
    if poss_match:
        end_char -= len(poss_match.group(0))
        text = text[: poss_match.start()]

    stripped = text.strip(" \t\r\n.,;:!?\"'()[]{}")
    if stripped and stripped in text:
        delta = text.find(stripped)
        start_char += delta
        end_char = start_char + len(stripped)
        text = stripped

    return start_char, end_char, text


def _build_token_to_entity_map(
    doc: Doc,
    raw_spans: list[tuple[int, int, str, str | None]],
    allowed_keys: set[str],
) -> dict[int, str]:
    """Map token indices inside the Doc to canonical node IDs."""
    token_map: dict[int, str] = {}
    for start_tok, end_tok, surface, _ in raw_spans:
        key = canonical_key(surface)
        if key not in allowed_keys:
            continue
        node_id = stable_entity_id(key)
        for tok_i in range(start_tok, end_tok):
            token_map[tok_i] = node_id
    return token_map


def _entity_for_subtree(token: Token, token_to_entity: dict[int, str]) -> str | None:
    """Resolve an entity ID on a token or its local noun phrase (excluding nested clauses/preps)."""
    queue = [token]
    while queue:
        current = queue.pop(0)
        if current.i in token_to_entity:
            return token_to_entity[current.i]
        for child in current.children:
            if child.dep_ in {"prep", "relcl", "acl", "conj", "cc", "appos"}:
                continue
            queue.append(child)
    return None


def _collect_subjects(verb: Token, token_to_entity: dict[int, str]) -> list[str]:
    subjects: list[str] = []
    for child in verb.children:
        if child.dep_ in {"nsubj", "nsubjpass", "csubj"}:
            ent = _entity_for_subtree(child, token_to_entity)
            if ent:
                subjects.append(ent)
                # Follow coordinated subjects (e.g., "Ada Lovelace and Charles Babbage")
                for conj in child.conjuncts:
                    conj_ent = _entity_for_subtree(conj, token_to_entity)
                    if conj_ent:
                        subjects.append(conj_ent)
    # Handle relative clauses ("design proposed by Charles Babbage")
    if not subjects and verb.dep_ in {"acl", "relcl"} and verb.head is not None:
        head_ent = _entity_for_subtree(verb.head, token_to_entity)
        if head_ent:
            subjects.append(head_ent)
    return list(dict.fromkeys(subjects))


def _collect_objects(verb: Token, token_to_entity: dict[int, str]) -> list[tuple[str, str]]:
    """Return list of (entity_id, prep_suffix) attached to verb."""
    results: list[tuple[str, str]] = []
    for child in verb.children:
        if child.dep_ in {"dobj", "obj", "attr", "oprd"}:
            ent = _entity_for_subtree(child, token_to_entity)
            if ent:
                results.append((ent, ""))
                for conj in child.conjuncts:
                    conj_ent = _entity_for_subtree(conj, token_to_entity)
                    if conj_ent:
                        results.append((conj_ent, ""))
            # Prepositional modifier on object ("ideas in computer science")
            for prep in child.children:
                if prep.dep_ == "prep":
                    for pobj in prep.children:
                        if pobj.dep_ == "pobj":
                            p_ent = _entity_for_subtree(pobj, token_to_entity)
                            if p_ent:
                                results.append((p_ent, prep.text.lower()))
                                for conj in pobj.conjuncts:
                                    c_ent = _entity_for_subtree(conj, token_to_entity)
                                    if c_ent:
                                        results.append((c_ent, prep.text.lower()))
        elif child.dep_ == "prep":
            prep_text = child.text.lower()
            for pobj in child.children:
                if pobj.dep_ == "pobj":
                    ent = _entity_for_subtree(pobj, token_to_entity)
                    if ent:
                        results.append((ent, prep_text))
                        for conj in pobj.conjuncts:
                            conj_ent = _entity_for_subtree(conj, token_to_entity)
                            if conj_ent:
                                results.append((conj_ent, prep_text))
        elif child.dep_ == "agent":
            for pobj in child.children:
                if pobj.dep_ == "pobj":
                    ent = _entity_for_subtree(pobj, token_to_entity)
                    if ent:
                        results.append((ent, "by"))
    return results


def _format_verb_relation(verb: Token, prep: str) -> str:
    lemma = verb.lemma_.lower()
    if lemma == "be" and any(c.dep_ == "acomp" for c in verb.children):
        acomp = next(c for c in verb.children if c.dep_ == "acomp")
        base = f"is {acomp.text.lower()}"
    elif lemma == "be":
        base = "is"
    else:
        base = verb.text.lower()
    return f"{base} {prep}".strip() if prep else base


def extract_entities_and_relations(
    text: str,
    source_id: str = "src_1",
    source_title: str = "Source Document",
    max_entities: int = 60,
    include_cooccurrence: bool = True,
) -> tuple[
    SourceDocument,
    list[GraphNode],
    list[GraphEdge],
    list[TransformationStageMeta],
]:
    """Run spaCy extraction returning indexed sentences, deduplicated nodes, and evidence-backed edges."""
    nlp = get_nlp()
    stages: list[TransformationStageMeta] = []

    # Stage 1: Document scanning & sentence segmentation
    t0 = time.perf_counter()
    doc = nlp(text)
    sentences: list[SentenceRecord] = []
    for idx, sent in enumerate(doc.sents):
        sent_text = sent.text.strip()
        if not sent_text:
            continue
        sentences.append(
            SentenceRecord(
                id=f"sent_{idx}",
                index=len(sentences),
                text=sent_text,
                startChar=sent.start_char,
                endChar=sent.end_char,
            )
        )
    if not sentences and text.strip():
        sentences.append(
            SentenceRecord(
                id="sent_0",
                index=0,
                text=text.strip(),
                startChar=0,
                endChar=len(text),
            )
        )
    source_doc = SourceDocument(
        id=source_id,
        title=source_title,
        text=text,
        sentences=sentences,
    )
    stages.append(
        TransformationStageMeta(
            stage="document_scan",
            durationMs=round((time.perf_counter() - t0) * 1000, 2),
            itemCount=len(sentences),
        )
    )

    # Stage 2: Candidate span highlighting
    t1 = time.perf_counter()
    raw_spans = _extract_candidate_spans(doc)
    stages.append(
        TransformationStageMeta(
            stage="entity_highlight",
            durationMs=round((time.perf_counter() - t1) * 1000, 2),
            itemCount=len(raw_spans),
        )
    )

    # Stage 3: Entity deduplication & canonical node assembly
    t2 = time.perf_counter()
    grouped_mentions: dict[str, list[EntityMention]] = defaultdict(list)
    grouped_variants: dict[str, list[str]] = defaultdict(list)
    grouped_spacy_labels: dict[str, list[str]] = defaultdict(list)
    grouped_sentences: dict[str, set[str]] = defaultdict(set)

    for start_tok, end_tok, surface, spacy_label in raw_spans:
        key = canonical_key(surface)
        if not key or key in GENERIC_STOPWORDS:
            continue
        start_char, end_char, clean_surface = _trim_span_to_normalized(doc, start_tok, end_tok)
        sent = _find_sentence_for_char(sentences, start_char)
        grouped_mentions[key].append(
            EntityMention(
                sourceId=source_id,
                sentenceId=sent.id,
                surfaceForm=clean_surface or normalize_surface(surface),
                startChar=start_char,
                endChar=end_char,
            )
        )
        grouped_variants[key].append(surface)
        if spacy_label:
            grouped_spacy_labels[key].append(spacy_label)
        grouped_sentences[key].add(sent.id)

    # Rank canonical entities by salience (mentions + sentence spread + NER priority)
    scored_keys: list[tuple[float, str]] = []
    max_mentions = max((len(m) for m in grouped_mentions.values()), default=1)
    total_sents = max(1, len(sentences))

    for key, mentions in grouped_mentions.items():
        freq_score = len(mentions) / max_mentions
        spread_score = len(grouped_sentences[key]) / total_sents
        ner_bonus = 0.2 if any(lbl != "PROPN" for lbl in grouped_spacy_labels[key]) else 0.0
        salience = round(min(1.0, 0.55 * freq_score + 0.30 * spread_score + ner_bonus + 0.1), 4)
        scored_keys.append((salience, key))

    scored_keys.sort(key=lambda item: (-item[0], item[1]))
    top_scored = scored_keys[:max_entities]
    allowed_keys = {key for _, key in top_scored}

    nodes_by_id: dict[str, GraphNode] = {}
    for salience, key in top_scored:
        node_id = stable_entity_id(key)
        variants = grouped_variants[key]
        display_label = _choose_display_label(variants)
        # Pick most frequent non-PROPN spacy label if present
        spacy_labels = [l for l in grouped_spacy_labels[key] if l != "PROPN"]
        dominant_spacy = max(set(spacy_labels), key=spacy_labels.count) if spacy_labels else None
        ent_type = classify_entity(display_label, dominant_spacy)
        aliases = sorted({normalize_surface(v) for v in variants if normalize_surface(v) and normalize_surface(v) != display_label})
        nodes_by_id[node_id] = GraphNode(
            id=node_id,
            label=display_label,
            canonicalKey=key,
            aliases=aliases,
            type=ent_type,
            salience=salience,
            mentionCount=len(grouped_mentions[key]),
            mentions=grouped_mentions[key],
        )

    stages.append(
        TransformationStageMeta(
            stage="entity_extract",
            durationMs=round((time.perf_counter() - t2) * 1000, 2),
            itemCount=len(nodes_by_id),
        )
    )

    # Stage 4: Evidence-backed relationship extraction
    t3 = time.perf_counter()
    token_to_entity = _build_token_to_entity_map(doc, raw_spans, allowed_keys)
    # Keyed by (source, target, relation_or_cooccurrence_bucket)
    edge_accumulator: dict[tuple[str, str, str], dict] = {}
    sentence_direct_pairs: dict[tuple[int, frozenset[str]], bool] = {}
    global_direct_pairs: set[frozenset[str]] = set()

    doc_sents = list(doc.sents)
    for sent_idx, sent in enumerate(doc_sents):
        sent_text = sent.text.strip()
        if not sent_text or sent_idx >= len(sentences):
            continue
        sent_rec = sentences[sent_idx]

        # 4a. Dependency SVO & prepositional verb extraction
        for token in sent:
            if token.pos_ not in {"VERB", "AUX"}:
                continue
            subjects = _collect_subjects(token, token_to_entity)
            objects = _collect_objects(token, token_to_entity)
            if not subjects or not objects:
                continue
            for subj_id in subjects:
                for obj_id, prep in objects:
                    if subj_id == obj_id:
                        continue
                    relation = _format_verb_relation(token, prep)
                    confidence = 0.86 if not prep else 0.80
                    ev = RelationshipEvidence(
                        sourceId=source_id,
                        sentenceId=sent_rec.id,
                        sentenceIndex=sent_rec.index,
                        quote=sent_rec.text,
                        startChar=sent_rec.startChar,
                        endChar=sent_rec.endChar,
                        method="dependency_svo",
                        confidence=confidence,
                        rawPredicate=relation,
                    )
                    key = (subj_id, obj_id, relation)
                    _accumulate_edge(
                        edge_accumulator,
                        key=key,
                        source=subj_id,
                        target=obj_id,
                        relation=relation,
                        category="direct",
                        method="dependency_svo",
                        directed=True,
                        confidence=confidence,
                        evidence=ev,
                    )
                    pair_key = frozenset({subj_id, obj_id})
                    sentence_direct_pairs[(sent_rec.index, pair_key)] = True
                    global_direct_pairs.add(pair_key)

        # 4b. Prepositional noun-to-noun associations ("development of COBOL")
        for token in sent:
            if token.dep_ == "prep" and token.head.pos_ in {"NOUN", "PROPN"}:
                head_ent = _entity_for_subtree(token.head, token_to_entity)
                if not head_ent:
                    continue
                for pobj in token.children:
                    if pobj.dep_ == "pobj":
                        obj_ent = _entity_for_subtree(pobj, token_to_entity)
                        if obj_ent and obj_ent != head_ent:
                            pair_key = frozenset({head_ent, obj_ent})
                            if sentence_direct_pairs.get((sent_rec.index, pair_key)):
                                continue
                            relation = f"linked via '{token.text.lower()}'"
                            confidence = 0.68
                            ev = RelationshipEvidence(
                                sourceId=source_id,
                                sentenceId=sent_rec.id,
                                sentenceIndex=sent_rec.index,
                                quote=sent_rec.text,
                                startChar=sent_rec.startChar,
                                endChar=sent_rec.endChar,
                                method="prepositional_pattern",
                                confidence=confidence,
                                rawPredicate=relation,
                            )
                            _accumulate_edge(
                                edge_accumulator,
                                key=(head_ent, obj_ent, relation),
                                source=head_ent,
                                target=obj_ent,
                                relation=relation,
                                category="direct",
                                method="prepositional_pattern",
                                directed=True,
                                confidence=confidence,
                                evidence=ev,
                            )
                            sentence_direct_pairs[(sent_rec.index, pair_key)] = True
                            global_direct_pairs.add(pair_key)

        # 4c. Transparent sentence co-occurrence fallback (undirected, lower confidence)
        if include_cooccurrence:
            sent_entities = list(
                dict.fromkeys(
                    token_to_entity[t.i]
                    for t in sent
                    if t.i in token_to_entity
                )
            )[:MAX_COOCCURRENCE_ENTITIES_PER_SENTENCE]
            for i in range(len(sent_entities)):
                for j in range(i + 1, len(sent_entities)):
                    a_id, b_id = sent_entities[i], sent_entities[j]
                    pair_key = frozenset({a_id, b_id})
                    if (
                        sentence_direct_pairs.get((sent_rec.index, pair_key))
                        or pair_key in global_direct_pairs
                    ):
                        continue
                    s_id, t_id = sorted((a_id, b_id))
                    ev = RelationshipEvidence(
                        sourceId=source_id,
                        sentenceId=sent_rec.id,
                        sentenceIndex=sent_rec.index,
                        quote=sent_rec.text,
                        startChar=sent_rec.startChar,
                        endChar=sent_rec.endChar,
                        method="sentence_cooccurrence",
                        confidence=0.40,
                        rawPredicate="co-mentioned",
                    )
                    _accumulate_edge(
                        edge_accumulator,
                        key=(s_id, t_id, "__cooccurrence__"),
                        source=s_id,
                        target=t_id,
                        relation="co-mentioned in sentence",
                        category="cooccurrence",
                        method="sentence_cooccurrence",
                        directed=False,
                        confidence=0.40,
                        evidence=ev,
                    )

    edges: list[GraphEdge] = []
    for idx, acc in enumerate(edge_accumulator.values()):
        weight = len(acc["evidence"])
        # Small bounded boost for multiple corroborating evidence sentences
        base_conf = acc["confidence"]
        boosted_conf = round(min(0.96, base_conf + 0.04 * (weight - 1)), 3)
        edge_hash = hashlib.sha1(
            f"{acc['source']}|{acc['target']}|{acc['relation']}".encode("utf-8")
        ).hexdigest()[:8]
        edges.append(
            GraphEdge(
                id=f"edge_{idx}_{edge_hash}",
                source=acc["source"],
                target=acc["target"],
                relation=acc["relation"],
                category=acc["category"],
                extractionMethod=acc["method"],
                directed=acc["directed"],
                weight=weight,
                confidence=boosted_conf,
                verified=False,
                evidence=acc["evidence"],
            )
        )

    stages.append(
        TransformationStageMeta(
            stage="relation_form",
            durationMs=round((time.perf_counter() - t3) * 1000, 2),
            itemCount=len(edges),
        )
    )

    return source_doc, list(nodes_by_id.values()), edges, stages


def _accumulate_edge(
    accumulator: dict[tuple[str, str, str], dict],
    key: tuple[str, str, str],
    source: str,
    target: str,
    relation: str,
    category: RelationshipCategory,
    method: ExtractionMethod,
    directed: bool,
    confidence: float,
    evidence: RelationshipEvidence,
) -> None:
    if key not in accumulator:
        accumulator[key] = {
            "source": source,
            "target": target,
            "relation": relation,
            "category": category,
            "method": method,
            "directed": directed,
            "confidence": confidence,
            "evidence": [evidence],
        }
    else:
        existing_sentences = {ev.sentenceId for ev in accumulator[key]["evidence"]}
        if evidence.sentenceId not in existing_sentences:
            accumulator[key]["evidence"].append(evidence)
        accumulator[key]["confidence"] = max(accumulator[key]["confidence"], confidence)
