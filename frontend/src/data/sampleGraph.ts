import type { KnowledgeGraph } from '../types/graph';

export const OFFLINE_SAMPLE_GRAPH: KnowledgeGraph = {
  "schemaVersion": "1.0.0",
  "id": "sample_computing_pioneers",
  "title": "Foundations of Computing & AI Pioneers",
  "generatedAt": "2026-12-12T16:54:43.131904+00:00",
  "engine": {
    "nlp": "spacy:en_core_web_sm",
    "graph": "networkx:3.4.2",
    "mode": "offline_fallback"
  },
  "sources": [
    {
      "id": "src_computing_pioneers",
      "title": "Foundations of Computing & AI Pioneers",
      "text": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London. The Analytical Engine was an early mechanical computer design proposed by Charles Babbage. Ada Lovelace wrote foundational notes describing how the Analytical Engine could execute algorithms. Alan Turing developed theoretical foundations in computer science and artificial intelligence. The University of Cambridge supported Alan Turing and his mathematical research. During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines. Grace Hopper pioneered compiler development and helped shape COBOL. COBOL became a widely adopted programming language for enterprise computing. IBM accelerated the adoption of enterprise computing systems and COBOL across global corporations. Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
      "sentences": [
        {
          "id": "sent_0",
          "index": 0,
          "text": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82
        },
        {
          "id": "sent_1",
          "index": 1,
          "text": "The Analytical Engine was an early mechanical computer design proposed by Charles Babbage.",
          "startChar": 83,
          "endChar": 173
        },
        {
          "id": "sent_2",
          "index": 2,
          "text": "Ada Lovelace wrote foundational notes describing how the Analytical Engine could execute algorithms.",
          "startChar": 174,
          "endChar": 274
        },
        {
          "id": "sent_3",
          "index": 3,
          "text": "Alan Turing developed theoretical foundations in computer science and artificial intelligence.",
          "startChar": 275,
          "endChar": 369
        },
        {
          "id": "sent_4",
          "index": 4,
          "text": "The University of Cambridge supported Alan Turing and his mathematical research.",
          "startChar": 370,
          "endChar": 450
        },
        {
          "id": "sent_5",
          "index": 5,
          "text": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551
        },
        {
          "id": "sent_6",
          "index": 6,
          "text": "Grace Hopper pioneered compiler development and helped shape COBOL.",
          "startChar": 552,
          "endChar": 619
        },
        {
          "id": "sent_7",
          "index": 7,
          "text": "COBOL became a widely adopted programming language for enterprise computing.",
          "startChar": 620,
          "endChar": 696
        },
        {
          "id": "sent_8",
          "index": 8,
          "text": "IBM accelerated the adoption of enterprise computing systems and COBOL across global corporations.",
          "startChar": 697,
          "endChar": 795
        },
        {
          "id": "sent_9",
          "index": 9,
          "text": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888
        }
      ]
    }
  ],
  "nodes": [
    {
      "id": "ent_alan_turing_3d224a",
      "label": "Alan Turing",
      "canonicalKey": "alan turing",
      "aliases": [],
      "type": "Person",
      "salience": 0.94,
      "mentionCount": 3,
      "clusterId": "cluster_1",
      "metrics": {
        "degree": 6,
        "weightedDegree": 6.0,
        "betweenness": 0.2288,
        "pageRank": 0.0862
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "surfaceForm": "Alan Turing",
          "startChar": 275,
          "endChar": 286
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_4",
          "surfaceForm": "Alan Turing",
          "startChar": 408,
          "endChar": 419
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "surfaceForm": "Alan Turing",
          "startChar": 472,
          "endChar": 483
        }
      ]
    },
    {
      "id": "ent_analytical_engine_13653f",
      "label": "Analytical Engine",
      "canonicalKey": "analytical engine",
      "aliases": [],
      "type": "Technology",
      "salience": 0.94,
      "mentionCount": 3,
      "clusterId": "cluster_2",
      "metrics": {
        "degree": 4,
        "weightedDegree": 5.0,
        "betweenness": 0.0588,
        "pageRank": 0.0632
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "surfaceForm": "Analytical Engine",
          "startChar": 54,
          "endChar": 71
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_1",
          "surfaceForm": "Analytical Engine",
          "startChar": 87,
          "endChar": 104
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_2",
          "surfaceForm": "Analytical Engine",
          "startChar": 231,
          "endChar": 248
        }
      ]
    },
    {
      "id": "ent_cobol_608813",
      "label": "COBOL",
      "canonicalKey": "cobol",
      "aliases": [],
      "type": "Technology",
      "salience": 0.74,
      "mentionCount": 3,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 5,
        "weightedDegree": 5.0,
        "betweenness": 0.0425,
        "pageRank": 0.0939
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "surfaceForm": "COBOL",
          "startChar": 613,
          "endChar": 618
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "surfaceForm": "COBOL",
          "startChar": 620,
          "endChar": 625
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_8",
          "surfaceForm": "COBOL",
          "startChar": 762,
          "endChar": 767
        }
      ]
    },
    {
      "id": "ent_ada_lovelace_070761",
      "label": "Ada Lovelace",
      "canonicalKey": "ada lovelace",
      "aliases": [],
      "type": "Person",
      "salience": 0.7267,
      "mentionCount": 2,
      "clusterId": "cluster_2",
      "metrics": {
        "degree": 4,
        "weightedDegree": 4.0,
        "betweenness": 0.0588,
        "pageRank": 0.0519
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "surfaceForm": "Ada Lovelace",
          "startChar": 0,
          "endChar": 12
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_2",
          "surfaceForm": "Ada Lovelace",
          "startChar": 174,
          "endChar": 186
        }
      ]
    },
    {
      "id": "ent_charles_babbage_76bf5f",
      "label": "Charles Babbage",
      "canonicalKey": "charles babbage",
      "aliases": [],
      "type": "Person",
      "salience": 0.7267,
      "mentionCount": 2,
      "clusterId": "cluster_2",
      "metrics": {
        "degree": 3,
        "weightedDegree": 4.0,
        "betweenness": 0.0,
        "pageRank": 0.0519
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "surfaceForm": "Charles Babbage",
          "startChar": 31,
          "endChar": 46
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_1",
          "surfaceForm": "Charles Babbage",
          "startChar": 157,
          "endChar": 172
        }
      ]
    },
    {
      "id": "ent_algorithms_5f0f56",
      "label": "algorithms",
      "canonicalKey": "algorithms",
      "aliases": [],
      "type": "Technology",
      "salience": 0.5267,
      "mentionCount": 2,
      "clusterId": "cluster_3",
      "metrics": {
        "degree": 5,
        "weightedDegree": 5.0,
        "betweenness": 0.2092,
        "pageRank": 0.0628
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_2",
          "surfaceForm": "algorithms",
          "startChar": 263,
          "endChar": 273
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "surfaceForm": "algorithms",
          "startChar": 837,
          "endChar": 847
        }
      ]
    },
    {
      "id": "ent_artificial_intelligence_21839c",
      "label": "artificial intelligence",
      "canonicalKey": "artificial intelligence",
      "aliases": [],
      "type": "Concept",
      "salience": 0.5267,
      "mentionCount": 2,
      "clusterId": "cluster_3",
      "metrics": {
        "degree": 4,
        "weightedDegree": 5.0,
        "betweenness": 0.098,
        "pageRank": 0.0639
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "surfaceForm": "artificial intelligence",
          "startChar": 345,
          "endChar": 368
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "surfaceForm": "artificial intelligence",
          "startChar": 803,
          "endChar": 826
        }
      ]
    },
    {
      "id": "ent_computer_science_0bbb84",
      "label": "computer science",
      "canonicalKey": "computer science",
      "aliases": [],
      "type": "Concept",
      "salience": 0.5267,
      "mentionCount": 2,
      "clusterId": "cluster_3",
      "metrics": {
        "degree": 4,
        "weightedDegree": 5.0,
        "betweenness": 0.098,
        "pageRank": 0.0639
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "surfaceForm": "computer science",
          "startChar": 324,
          "endChar": 340
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "surfaceForm": "computer science",
          "startChar": 849,
          "endChar": 865
        }
      ]
    },
    {
      "id": "ent_enterprise_computing_9d4602",
      "label": "enterprise computing",
      "canonicalKey": "enterprise computing",
      "aliases": [],
      "type": "Technology",
      "salience": 0.5267,
      "mentionCount": 2,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0033,
        "pageRank": 0.0582
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "surfaceForm": "enterprise computing",
          "startChar": 675,
          "endChar": 695
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_8",
          "surfaceForm": "enterprise computing",
          "startChar": 729,
          "endChar": 749
        }
      ]
    },
    {
      "id": "ent_bletchley_park_401c89",
      "label": "Bletchley Park",
      "canonicalKey": "bletchley park",
      "aliases": [],
      "type": "Place",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_1",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0,
        "pageRank": 0.0464
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "surfaceForm": "Bletchley Park",
          "startChar": 494,
          "endChar": 508
        }
      ]
    },
    {
      "id": "ent_grace_hopper_c3922c",
      "label": "Grace Hopper",
      "canonicalKey": "grace hopper",
      "aliases": [],
      "type": "Person",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 2,
        "weightedDegree": 2.0,
        "betweenness": 0.0,
        "pageRank": 0.0415
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "surfaceForm": "Grace Hopper",
          "startChar": 552,
          "endChar": 564
        }
      ]
    },
    {
      "id": "ent_ibm_d3ac7a",
      "label": "IBM",
      "canonicalKey": "ibm",
      "aliases": [],
      "type": "Organisation",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 2,
        "weightedDegree": 2.0,
        "betweenness": 0.0,
        "pageRank": 0.0403
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_8",
          "surfaceForm": "IBM",
          "startChar": 697,
          "endChar": 700
        }
      ]
    },
    {
      "id": "ent_london_1645ee",
      "label": "London",
      "canonicalKey": "london",
      "aliases": [],
      "type": "Place",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_2",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0,
        "pageRank": 0.0407
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "surfaceForm": "London",
          "startChar": 75,
          "endChar": 81
        }
      ]
    },
    {
      "id": "ent_university_of_cambridge_66ed3e",
      "label": "University of Cambridge",
      "canonicalKey": "university of cambridge",
      "aliases": [],
      "type": "Organisation",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_1",
      "metrics": {
        "degree": 1,
        "weightedDegree": 1.0,
        "betweenness": 0.0,
        "pageRank": 0.0201
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_4",
          "surfaceForm": "University of Cambridge",
          "startChar": 374,
          "endChar": 397
        }
      ]
    },
    {
      "id": "ent_world_war_ii_0d4964",
      "label": "World War II",
      "canonicalKey": "world war ii",
      "aliases": [],
      "type": "Event",
      "salience": 0.5133,
      "mentionCount": 1,
      "clusterId": "cluster_1",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0,
        "pageRank": 0.0464
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "surfaceForm": "World War II",
          "startChar": 458,
          "endChar": 470
        }
      ]
    },
    {
      "id": "ent_compiler_development_5bf9a6",
      "label": "compiler development",
      "canonicalKey": "compiler development",
      "aliases": [],
      "type": "Technology",
      "salience": 0.3133,
      "mentionCount": 1,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 2,
        "weightedDegree": 2.0,
        "betweenness": 0.0,
        "pageRank": 0.0415
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "surfaceForm": "compiler development",
          "startChar": 575,
          "endChar": 595
        }
      ]
    },
    {
      "id": "ent_cryptography_48c910",
      "label": "cryptography",
      "canonicalKey": "cryptography",
      "aliases": [],
      "type": "Concept",
      "salience": 0.3133,
      "mentionCount": 1,
      "clusterId": "cluster_1",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0,
        "pageRank": 0.0464
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "surfaceForm": "cryptography",
          "startChar": 512,
          "endChar": 524
        }
      ]
    },
    {
      "id": "ent_knowledge_graphs_1dbcc5",
      "label": "knowledge graphs",
      "canonicalKey": "knowledge graphs",
      "aliases": [],
      "type": "Technology",
      "salience": 0.3133,
      "mentionCount": 1,
      "clusterId": "cluster_3",
      "metrics": {
        "degree": 3,
        "weightedDegree": 3.0,
        "betweenness": 0.0,
        "pageRank": 0.0403
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "surfaceForm": "knowledge graphs",
          "startChar": 871,
          "endChar": 887
        }
      ]
    },
    {
      "id": "ent_programming_language_d3c7e9",
      "label": "programming language",
      "canonicalKey": "programming language",
      "aliases": [],
      "type": "Technology",
      "salience": 0.3133,
      "mentionCount": 1,
      "clusterId": "cluster_0",
      "metrics": {
        "degree": 2,
        "weightedDegree": 2.0,
        "betweenness": 0.0,
        "pageRank": 0.0403
      },
      "mentions": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "surfaceForm": "programming language",
          "startChar": 650,
          "endChar": 670
        }
      ]
    }
  ],
  "edges": [
    {
      "id": "edge_0_94f8e916",
      "source": "ent_ada_lovelace_070761",
      "target": "ent_charles_babbage_76bf5f",
      "relation": "collaborated with",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "collaborated with"
        }
      ]
    },
    {
      "id": "edge_1_984685ae",
      "source": "ent_ada_lovelace_070761",
      "target": "ent_analytical_engine_13653f",
      "relation": "collaborated on",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "collaborated on"
        }
      ]
    },
    {
      "id": "edge_2_af8d405c",
      "source": "ent_analytical_engine_13653f",
      "target": "ent_london_1645ee",
      "relation": "linked via 'in'",
      "category": "direct",
      "extractionMethod": "prepositional_pattern",
      "directed": true,
      "weight": 1,
      "confidence": 0.68,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "prepositional_pattern",
          "confidence": 0.68,
          "rawPredicate": "linked via 'in'"
        }
      ]
    },
    {
      "id": "edge_3_3fb847f1",
      "source": "ent_ada_lovelace_070761",
      "target": "ent_london_1645ee",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_4_f38060e5",
      "source": "ent_analytical_engine_13653f",
      "target": "ent_charles_babbage_76bf5f",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 2,
      "confidence": 0.44,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        },
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_1",
          "sentenceIndex": 1,
          "quote": "The Analytical Engine was an early mechanical computer design proposed by Charles Babbage.",
          "startChar": 83,
          "endChar": 173,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_5_c28e7c8a",
      "source": "ent_charles_babbage_76bf5f",
      "target": "ent_london_1645ee",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_0",
          "sentenceIndex": 0,
          "quote": "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London.",
          "startChar": 0,
          "endChar": 82,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_6_b2fca5eb",
      "source": "ent_analytical_engine_13653f",
      "target": "ent_algorithms_5f0f56",
      "relation": "execute",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.86,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_2",
          "sentenceIndex": 2,
          "quote": "Ada Lovelace wrote foundational notes describing how the Analytical Engine could execute algorithms.",
          "startChar": 174,
          "endChar": 274,
          "method": "dependency_svo",
          "confidence": 0.86,
          "rawPredicate": "execute"
        }
      ]
    },
    {
      "id": "edge_7_9a7c142c",
      "source": "ent_ada_lovelace_070761",
      "target": "ent_algorithms_5f0f56",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_2",
          "sentenceIndex": 2,
          "quote": "Ada Lovelace wrote foundational notes describing how the Analytical Engine could execute algorithms.",
          "startChar": 174,
          "endChar": 274,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_8_41391865",
      "source": "ent_alan_turing_3d224a",
      "target": "ent_computer_science_0bbb84",
      "relation": "developed in",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "sentenceIndex": 3,
          "quote": "Alan Turing developed theoretical foundations in computer science and artificial intelligence.",
          "startChar": 275,
          "endChar": 369,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "developed in"
        }
      ]
    },
    {
      "id": "edge_9_b3003d98",
      "source": "ent_alan_turing_3d224a",
      "target": "ent_artificial_intelligence_21839c",
      "relation": "developed in",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "sentenceIndex": 3,
          "quote": "Alan Turing developed theoretical foundations in computer science and artificial intelligence.",
          "startChar": 275,
          "endChar": 369,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "developed in"
        }
      ]
    },
    {
      "id": "edge_10_4203d864",
      "source": "ent_artificial_intelligence_21839c",
      "target": "ent_computer_science_0bbb84",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_3",
          "sentenceIndex": 3,
          "quote": "Alan Turing developed theoretical foundations in computer science and artificial intelligence.",
          "startChar": 275,
          "endChar": 369,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_11_9e149350",
      "source": "ent_university_of_cambridge_66ed3e",
      "target": "ent_alan_turing_3d224a",
      "relation": "supported",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.86,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_4",
          "sentenceIndex": 4,
          "quote": "The University of Cambridge supported Alan Turing and his mathematical research.",
          "startChar": 370,
          "endChar": 450,
          "method": "dependency_svo",
          "confidence": 0.86,
          "rawPredicate": "supported"
        }
      ]
    },
    {
      "id": "edge_12_303c1f97",
      "source": "ent_alan_turing_3d224a",
      "target": "ent_world_war_ii_0d4964",
      "relation": "worked during",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "worked during"
        }
      ]
    },
    {
      "id": "edge_13_27aacb1c",
      "source": "ent_alan_turing_3d224a",
      "target": "ent_bletchley_park_401c89",
      "relation": "worked at",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "worked at"
        }
      ]
    },
    {
      "id": "edge_14_0031c795",
      "source": "ent_alan_turing_3d224a",
      "target": "ent_cryptography_48c910",
      "relation": "worked on",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "worked on"
        }
      ]
    },
    {
      "id": "edge_15_75440e61",
      "source": "ent_bletchley_park_401c89",
      "target": "ent_world_war_ii_0d4964",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_16_2ffe3f1b",
      "source": "ent_cryptography_48c910",
      "target": "ent_world_war_ii_0d4964",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_17_72974c1c",
      "source": "ent_bletchley_park_401c89",
      "target": "ent_cryptography_48c910",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_5",
          "sentenceIndex": 5,
          "quote": "During World War II, Alan Turing worked at Bletchley Park on cryptography and codebreaking machines.",
          "startChar": 451,
          "endChar": 551,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_18_706e89c7",
      "source": "ent_grace_hopper_c3922c",
      "target": "ent_compiler_development_5bf9a6",
      "relation": "pioneered",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.86,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "sentenceIndex": 6,
          "quote": "Grace Hopper pioneered compiler development and helped shape COBOL.",
          "startChar": 552,
          "endChar": 619,
          "method": "dependency_svo",
          "confidence": 0.86,
          "rawPredicate": "pioneered"
        }
      ]
    },
    {
      "id": "edge_19_5830e5ff",
      "source": "ent_cobol_608813",
      "target": "ent_grace_hopper_c3922c",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "sentenceIndex": 6,
          "quote": "Grace Hopper pioneered compiler development and helped shape COBOL.",
          "startChar": 552,
          "endChar": 619,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_20_1440c25f",
      "source": "ent_cobol_608813",
      "target": "ent_compiler_development_5bf9a6",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_6",
          "sentenceIndex": 6,
          "quote": "Grace Hopper pioneered compiler development and helped shape COBOL.",
          "startChar": 552,
          "endChar": 619,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_21_919f5212",
      "source": "ent_cobol_608813",
      "target": "ent_programming_language_d3c7e9",
      "relation": "became",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.86,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "sentenceIndex": 7,
          "quote": "COBOL became a widely adopted programming language for enterprise computing.",
          "startChar": 620,
          "endChar": 696,
          "method": "dependency_svo",
          "confidence": 0.86,
          "rawPredicate": "became"
        }
      ]
    },
    {
      "id": "edge_22_35dcdd7a",
      "source": "ent_cobol_608813",
      "target": "ent_enterprise_computing_9d4602",
      "relation": "became for",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "sentenceIndex": 7,
          "quote": "COBOL became a widely adopted programming language for enterprise computing.",
          "startChar": 620,
          "endChar": 696,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "became for"
        }
      ]
    },
    {
      "id": "edge_23_a3fbf081",
      "source": "ent_programming_language_d3c7e9",
      "target": "ent_enterprise_computing_9d4602",
      "relation": "linked via 'for'",
      "category": "direct",
      "extractionMethod": "prepositional_pattern",
      "directed": true,
      "weight": 1,
      "confidence": 0.68,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_7",
          "sentenceIndex": 7,
          "quote": "COBOL became a widely adopted programming language for enterprise computing.",
          "startChar": 620,
          "endChar": 696,
          "method": "prepositional_pattern",
          "confidence": 0.68,
          "rawPredicate": "linked via 'for'"
        }
      ]
    },
    {
      "id": "edge_24_14606ab8",
      "source": "ent_ibm_d3ac7a",
      "target": "ent_enterprise_computing_9d4602",
      "relation": "accelerated of",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_8",
          "sentenceIndex": 8,
          "quote": "IBM accelerated the adoption of enterprise computing systems and COBOL across global corporations.",
          "startChar": 697,
          "endChar": 795,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "accelerated of"
        }
      ]
    },
    {
      "id": "edge_25_9cd4166d",
      "source": "ent_cobol_608813",
      "target": "ent_ibm_d3ac7a",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_8",
          "sentenceIndex": 8,
          "quote": "IBM accelerated the adoption of enterprise computing systems and COBOL across global corporations.",
          "startChar": 697,
          "endChar": 795,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_26_117432dc",
      "source": "ent_artificial_intelligence_21839c",
      "target": "ent_algorithms_5f0f56",
      "relation": "builds on",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "builds on"
        }
      ]
    },
    {
      "id": "edge_27_2cab6aa7",
      "source": "ent_artificial_intelligence_21839c",
      "target": "ent_computer_science_0bbb84",
      "relation": "builds on",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "builds on"
        }
      ]
    },
    {
      "id": "edge_28_9c438fb8",
      "source": "ent_artificial_intelligence_21839c",
      "target": "ent_knowledge_graphs_1dbcc5",
      "relation": "builds on",
      "category": "direct",
      "extractionMethod": "dependency_svo",
      "directed": true,
      "weight": 1,
      "confidence": 0.8,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "dependency_svo",
          "confidence": 0.8,
          "rawPredicate": "builds on"
        }
      ]
    },
    {
      "id": "edge_29_247afd9f",
      "source": "ent_algorithms_5f0f56",
      "target": "ent_computer_science_0bbb84",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_30_51190841",
      "source": "ent_algorithms_5f0f56",
      "target": "ent_knowledge_graphs_1dbcc5",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    },
    {
      "id": "edge_31_fb3dba84",
      "source": "ent_computer_science_0bbb84",
      "target": "ent_knowledge_graphs_1dbcc5",
      "relation": "co-mentioned in sentence",
      "category": "cooccurrence",
      "extractionMethod": "sentence_cooccurrence",
      "directed": false,
      "weight": 1,
      "confidence": 0.4,
      "verified": false,
      "evidence": [
        {
          "sourceId": "src_computing_pioneers",
          "sentenceId": "sent_9",
          "sentenceIndex": 9,
          "quote": "Modern artificial intelligence builds on algorithms, computer science, and knowledge graphs.",
          "startChar": 796,
          "endChar": 888,
          "method": "sentence_cooccurrence",
          "confidence": 0.4,
          "rawPredicate": "co-mentioned"
        }
      ]
    }
  ],
  "clusters": [
    {
      "id": "cluster_0",
      "label": "COBOL Cluster",
      "nodeIds": [
        "ent_cobol_608813",
        "ent_enterprise_computing_9d4602",
        "ent_compiler_development_5bf9a6",
        "ent_grace_hopper_c3922c",
        "ent_ibm_d3ac7a",
        "ent_programming_language_d3c7e9"
      ],
      "size": 6
    },
    {
      "id": "cluster_1",
      "label": "Alan Turing Cluster",
      "nodeIds": [
        "ent_alan_turing_3d224a",
        "ent_bletchley_park_401c89",
        "ent_cryptography_48c910",
        "ent_world_war_ii_0d4964",
        "ent_university_of_cambridge_66ed3e"
      ],
      "size": 5
    },
    {
      "id": "cluster_2",
      "label": "Analytical Engine Cluster",
      "nodeIds": [
        "ent_analytical_engine_13653f",
        "ent_charles_babbage_76bf5f",
        "ent_ada_lovelace_070761",
        "ent_london_1645ee"
      ],
      "size": 4
    },
    {
      "id": "cluster_3",
      "label": "artificial intelligence Cluster",
      "nodeIds": [
        "ent_artificial_intelligence_21839c",
        "ent_computer_science_0bbb84",
        "ent_algorithms_5f0f56",
        "ent_knowledge_graphs_1dbcc5"
      ],
      "size": 4
    }
  ],
  "analytics": {
    "nodeCount": 19,
    "edgeCount": 32,
    "directEdgeCount": 18,
    "cooccurrenceEdgeCount": 14,
    "density": 0.1813,
    "componentCount": 2,
    "clusterCount": 4,
    "topHubs": [
      {
        "nodeId": "ent_cobol_608813",
        "label": "COBOL",
        "degree": 5,
        "pageRank": 0.0939
      },
      {
        "nodeId": "ent_alan_turing_3d224a",
        "label": "Alan Turing",
        "degree": 6,
        "pageRank": 0.0862
      },
      {
        "nodeId": "ent_artificial_intelligence_21839c",
        "label": "artificial intelligence",
        "degree": 4,
        "pageRank": 0.0639
      },
      {
        "nodeId": "ent_computer_science_0bbb84",
        "label": "computer science",
        "degree": 4,
        "pageRank": 0.0639
      },
      {
        "nodeId": "ent_analytical_engine_13653f",
        "label": "Analytical Engine",
        "degree": 4,
        "pageRank": 0.0632
      }
    ],
    "typeDistribution": {
      "Person": 4,
      "Organisation": 2,
      "Concept": 3,
      "Place": 2,
      "Technology": 7,
      "Event": 1,
      "Other": 0
    }
  },
  "pipelineStages": [
    {
      "stage": "document_scan",
      "durationMs": 24.57,
      "itemCount": 10
    },
    {
      "stage": "entity_highlight",
      "durationMs": 1.4,
      "itemCount": 31
    },
    {
      "stage": "entity_extract",
      "durationMs": 0.64,
      "itemCount": 19
    },
    {
      "stage": "relation_form",
      "durationMs": 0.65,
      "itemCount": 32
    },
    {
      "stage": "cluster_assemble",
      "durationMs": 2.36,
      "itemCount": 4
    }
  ]
};
