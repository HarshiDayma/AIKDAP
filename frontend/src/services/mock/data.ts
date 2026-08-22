/**
 * Demo dataset for AIKDAP.
 *
 * Every page can be driven entirely from this file, so the product is fully
 * previewable before the FastAPI backend is live. Shapes match `src/types`
 * exactly — the real API is a drop-in replacement.
 */
import { AGENT_META, AGENT_ORDER } from '@/lib/constants';
import type {
  ActivityItem,
  AgentKey,
  AgentStatus,
  AppNotification,
  ChatMessage,
  CreditBalance,
  Dataset,
  KpiMetric,
  Paper,
  ResearchSession,
  ResearchSessionDetail,
  RoadmapPhase,
  Synopsis,
  SystemHealth,
  TechStackRecommendation,
  UserSettings,
  Workspace,
} from '@/types';

/* -------------------------------------------------------------------------- */
/* Time helpers — everything is relative to "now" so the demo never goes stale */
/* -------------------------------------------------------------------------- */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const minutesAgo = (n: number) => new Date(Date.now() - n * MINUTE).toISOString();
export const hoursAgo = (n: number) => new Date(Date.now() - n * HOUR).toISOString();
export const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();
export const daysAhead = (n: number) => new Date(Date.now() + n * DAY).toISOString();

/* -------------------------------------------------------------------------- */
/* Agents                                                                     */
/* -------------------------------------------------------------------------- */

const DEPENDENCIES: Record<AgentKey, AgentKey[]> = {
  orchestrator: [],
  paper_search: ['orchestrator'],
  internet_research: ['orchestrator'],
  dataset: ['orchestrator'],
  tech_stack: ['orchestrator'],
  synthesis: ['paper_search', 'internet_research', 'dataset', 'tech_stack'],
};

export function buildAgent(
  key: AgentKey,
  overrides: Partial<AgentStatus> = {},
): AgentStatus {
  const meta = AGENT_META[key];
  return {
    key,
    name: meta.name,
    role: meta.role,
    state: 'idle',
    progress: 0,
    message: 'Waiting for orchestrator',
    itemsFound: 0,
    tokensUsed: 0,
    startedAt: null,
    completedAt: null,
    dependsOn: DEPENDENCIES[key],
    logs: [],
    ...overrides,
  };
}

export function idleAgents(): AgentStatus[] {
  return AGENT_ORDER.map((key) => buildAgent(key));
}

function completedAgents(): AgentStatus[] {
  const results: Record<AgentKey, { items: number; tokens: number; message: string }> = {
    orchestrator: { items: 5, tokens: 3_120, message: 'Run plan executed across 5 agents' },
    paper_search: { items: 48, tokens: 61_400, message: '48 papers retrieved, 32 kept after relevance filter' },
    internet_research: { items: 26, tokens: 24_800, message: '26 web sources summarised and de-duplicated' },
    dataset: { items: 9, tokens: 11_250, message: '9 benchmark datasets matched to the objective' },
    tech_stack: { items: 12, tokens: 14_900, message: '12 components scored for compatibility' },
    synthesis: { items: 1, tokens: 78_300, message: 'Synopsis, gap analysis and roadmap generated' },
  };

  return AGENT_ORDER.map((key, index) =>
    buildAgent(key, {
      state: 'completed',
      progress: 100,
      itemsFound: results[key].items,
      tokensUsed: results[key].tokens,
      message: results[key].message,
      startedAt: minutesAgo(64 - index * 2),
      completedAt: minutesAgo(48 - index * 3),
      logs: [
        {
          id: `${key}_log_1`,
          timestamp: minutesAgo(62 - index * 2),
          level: 'info',
          message: `${AGENT_META[key].name} started`,
        },
        {
          id: `${key}_log_2`,
          timestamp: minutesAgo(50 - index * 3),
          level: 'success',
          message: results[key].message,
        },
      ],
    }),
  );
}

function runningAgents(): AgentStatus[] {
  const states: Record<AgentKey, Partial<AgentStatus>> = {
    orchestrator: {
      state: 'completed',
      progress: 100,
      itemsFound: 5,
      tokensUsed: 2_940,
      message: 'Plan dispatched to 4 parallel agents',
      startedAt: minutesAgo(9),
      completedAt: minutesAgo(8),
    },
    paper_search: {
      state: 'running',
      progress: 72,
      itemsFound: 31,
      tokensUsed: 38_100,
      message: 'Scoring relevance for 31 candidates from arXiv + OpenAlex',
      startedAt: minutesAgo(8),
    },
    internet_research: {
      state: 'running',
      progress: 54,
      itemsFound: 14,
      tokensUsed: 12_600,
      message: 'Crawling clinical imaging vendor documentation',
      startedAt: minutesAgo(8),
    },
    dataset: {
      state: 'completed',
      progress: 100,
      itemsFound: 6,
      tokensUsed: 8_400,
      message: '6 medical imaging corpora matched',
      startedAt: minutesAgo(8),
      completedAt: minutesAgo(3),
    },
    tech_stack: {
      state: 'running',
      progress: 38,
      itemsFound: 5,
      tokensUsed: 6_200,
      message: 'Evaluating serving stacks for 3D volume inference',
      startedAt: minutesAgo(7),
    },
    synthesis: {
      state: 'queued',
      progress: 0,
      message: 'Waiting on 3 upstream agents',
    },
  };

  return AGENT_ORDER.map((key) =>
    buildAgent(key, {
      ...states[key],
      logs: [
        {
          id: `${key}_rl_1`,
          timestamp: minutesAgo(8),
          level: 'info',
          message: `${AGENT_META[key].name} ${states[key].state === 'queued' ? 'queued' : 'started'}`,
        },
      ],
    }),
  );
}

function failedAgents(): AgentStatus[] {
  return AGENT_ORDER.map((key) => {
    if (key === 'orchestrator' || key === 'paper_search') {
      return buildAgent(key, {
        state: 'completed',
        progress: 100,
        itemsFound: key === 'paper_search' ? 22 : 5,
        tokensUsed: key === 'paper_search' ? 28_400 : 2_100,
        message: key === 'paper_search' ? '22 papers retrieved' : 'Plan dispatched',
        startedAt: hoursAgo(30),
        completedAt: hoursAgo(29),
      });
    }
    if (key === 'internet_research') {
      return buildAgent(key, {
        state: 'failed',
        progress: 41,
        itemsFound: 3,
        tokensUsed: 5_900,
        message: 'Search provider returned 429 after 3 retries — rate limit exceeded',
        startedAt: hoursAgo(30),
        completedAt: hoursAgo(29),
        logs: [
          {
            id: 'fail_1',
            timestamp: hoursAgo(29),
            level: 'error',
            message: 'SerpAPI quota exhausted (HTTP 429). Add a key in Settings → API Keys.',
          },
        ],
      });
    }
    return buildAgent(key, { state: 'idle', message: 'Cancelled — upstream agent failed' });
  });
}

/* -------------------------------------------------------------------------- */
/* Papers                                                                     */
/* -------------------------------------------------------------------------- */

export const RAG_PAPERS: Paper[] = [
  {
    id: 'paper_rag_lewis',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus', 'Fabio Petroni'],
    year: 2020,
    venue: 'NeurIPS',
    citations: 6421,
    relevance: 98,
    abstract:
      'We introduce RAG models where the parametric memory is a pre-trained seq2seq model and the non-parametric memory is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever.',
    keyFindings: [
      'Hybrid parametric + non-parametric memory beats seq2seq-only baselines on open-domain QA',
      'Retrieved passages can be swapped at inference time without retraining',
      'Generation is measurably more factual and more specific than a closed-book model',
    ],
    methodologies: ['Dense retrieval (DPR)', 'BART generator', 'Marginalised decoding'],
    datasetsUsed: ['Natural Questions', 'TriviaQA', 'WebQuestions'],
    limitations: ['Index staleness', 'Retriever errors propagate to the generator'],
    codeUrl: 'https://github.com/huggingface/transformers',
    pdfUrl: 'https://arxiv.org/pdf/2005.11401',
    doi: '10.48550/arXiv.2005.11401',
    openAccess: true,
    tags: ['rag', 'open-domain-qa', 'foundational'],
  },
  {
    id: 'paper_dpr',
    title: 'Dense Passage Retrieval for Open-Domain Question Answering',
    authors: ['Vladimir Karpukhin', 'Barlas Oğuz', 'Sewon Min', 'Danqi Chen'],
    year: 2020,
    venue: 'EMNLP',
    citations: 4187,
    relevance: 94,
    abstract:
      'We show that retrieval can be practically implemented using dense representations alone, where embeddings are learned from a small number of questions and passages by a simple dual-encoder framework.',
    keyFindings: [
      'Dual-encoder dense retrieval outperforms BM25 by 9–19% top-20 accuracy',
      'In-batch negatives are the single largest training lever',
      'Retrieval quality dominates end-to-end QA accuracy',
    ],
    methodologies: ['Dual-encoder', 'In-batch negative sampling', 'FAISS index'],
    datasetsUsed: ['Natural Questions', 'TriviaQA', 'SQuAD'],
    limitations: ['Weak on rare entities', 'Requires supervised pairs'],
    codeUrl: 'https://github.com/facebookresearch/DPR',
    pdfUrl: 'https://arxiv.org/pdf/2004.04906',
    doi: '10.48550/arXiv.2004.04906',
    openAccess: true,
    tags: ['retrieval', 'dense-vectors'],
  },
  {
    id: 'paper_colbert',
    title: 'ColBERTv2: Effective and Efficient Retrieval via Lightweight Late Interaction',
    authors: ['Keshav Santhanam', 'Omar Khattab', 'Jon Saad-Falcon', 'Matei Zaharia'],
    year: 2022,
    venue: 'NAACL',
    citations: 1120,
    relevance: 91,
    abstract:
      'ColBERTv2 couples an aggressive residual compression mechanism with a denoised supervision strategy to simultaneously improve the quality and space footprint of late interaction retrieval.',
    keyFindings: [
      'Late interaction retains token-level signal that single-vector encoders lose',
      'Residual compression cuts index size 6–10× at equal quality',
      'Strongest zero-shot generalisation across the BEIR suite',
    ],
    methodologies: ['Late interaction', 'Residual compression', 'Distillation'],
    datasetsUsed: ['MS MARCO', 'BEIR'],
    limitations: ['Higher query latency than single-vector ANN', 'Complex serving path'],
    codeUrl: 'https://github.com/stanford-futuredata/ColBERT',
    pdfUrl: 'https://arxiv.org/pdf/2112.01488',
    doi: '10.48550/arXiv.2112.01488',
    openAccess: true,
    tags: ['retrieval', 'efficiency', 'beir'],
  },
  {
    id: 'paper_self_rag',
    title: 'Self-RAG: Learning to Retrieve, Generate and Critique through Self-Reflection',
    authors: ['Akari Asai', 'Zeqiu Wu', 'Yizhong Wang', 'Hannaneh Hajishirzi'],
    year: 2023,
    venue: 'ICLR',
    citations: 980,
    relevance: 96,
    abstract:
      'Self-RAG trains a single LM to adaptively retrieve passages on demand and to reflect on retrievals and its own generations using special reflection tokens.',
    keyFindings: [
      'Adaptive retrieval beats always-retrieve on both accuracy and cost',
      'Reflection tokens give controllable factuality at inference time',
      'Outperforms ChatGPT and retrieval-augmented Llama2-chat on fact verification',
    ],
    methodologies: ['Reflection tokens', 'Critic-guided training', 'Adaptive retrieval'],
    datasetsUsed: ['PopQA', 'PubHealth', 'ASQA'],
    limitations: ['Requires critic-labelled training data', 'Sensitive to threshold tuning'],
    codeUrl: 'https://github.com/AkariAsai/self-rag',
    pdfUrl: 'https://arxiv.org/pdf/2310.11511',
    doi: '10.48550/arXiv.2310.11511',
    openAccess: true,
    tags: ['rag', 'self-reflection', 'factuality'],
  },
  {
    id: 'paper_raptor',
    title: 'RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval',
    authors: ['Parth Sarthi', 'Salman Abdullah', 'Aditi Tuli', 'Christopher D. Manning'],
    year: 2024,
    venue: 'ICLR',
    citations: 412,
    relevance: 89,
    abstract:
      'RAPTOR recursively embeds, clusters and summarises chunks of text, constructing a tree with differing levels of summarisation from the bottom up.',
    keyFindings: [
      'Tree-structured summaries answer multi-hop questions flat chunking misses',
      '+20% absolute accuracy on QuALITY when paired with GPT-4',
      'Retrieval can select the abstraction level per query',
    ],
    methodologies: ['Recursive clustering', 'Hierarchical summarisation', 'Tree traversal retrieval'],
    datasetsUsed: ['QuALITY', 'NarrativeQA', 'QASPER'],
    limitations: ['Index construction cost scales with corpus', 'Summary drift on long documents'],
    codeUrl: 'https://github.com/parthsarthi03/raptor',
    pdfUrl: 'https://arxiv.org/pdf/2401.18059',
    doi: '10.48550/arXiv.2401.18059',
    openAccess: true,
    tags: ['hierarchical', 'long-context', 'multi-hop'],
  },
  {
    id: 'paper_hyde',
    title: 'Precise Zero-Shot Dense Retrieval without Relevance Labels',
    authors: ['Luyu Gao', 'Xueguang Ma', 'Jimmy Lin', 'Jamie Callan'],
    year: 2023,
    venue: 'ACL',
    citations: 736,
    relevance: 84,
    abstract:
      'HyDE generates a hypothetical document for a query with an instruction-following LM, then encodes it with an unsupervised contrastive encoder to retrieve real neighbours.',
    keyFindings: [
      'Zero-shot HyDE matches fine-tuned retrievers on several BEIR tasks',
      'Hypothetical documents bridge the query/document vocabulary gap',
      'No relevance labels required for new domains',
    ],
    methodologies: ['Hypothetical document embeddings', 'Contrastive encoders'],
    datasetsUsed: ['BEIR', 'MS MARCO'],
    limitations: ['Extra generation latency per query', 'Hallucinated hypotheticals can mislead retrieval'],
    codeUrl: 'https://github.com/texttron/hyde',
    pdfUrl: 'https://arxiv.org/pdf/2212.10496',
    doi: '10.48550/arXiv.2212.10496',
    openAccess: true,
    tags: ['zero-shot', 'query-expansion'],
  },
  {
    id: 'paper_atlas',
    title: 'Atlas: Few-shot Learning with Retrieval Augmented Language Models',
    authors: ['Gautier Izacard', 'Patrick Lewis', 'Maria Lomeli', 'Edouard Grave'],
    year: 2022,
    venue: 'JMLR',
    citations: 1345,
    relevance: 86,
    abstract:
      'Atlas is a carefully designed and pre-trained retrieval-augmented language model able to learn knowledge-intensive tasks with very few training examples.',
    keyFindings: [
      '64-shot Atlas beats a 540B parameter closed-book model with 50× fewer parameters',
      'Joint retriever/generator pre-training is the key ingredient',
      'Index can be updated to reflect new knowledge without retraining',
    ],
    methodologies: ['Joint pre-training', 'Fusion-in-decoder', 'Few-shot adaptation'],
    datasetsUsed: ['Natural Questions', 'KILT', 'MMLU'],
    limitations: ['Expensive pre-training', 'Index refresh cost'],
    codeUrl: 'https://github.com/facebookresearch/atlas',
    pdfUrl: 'https://arxiv.org/pdf/2208.03299',
    doi: '10.48550/arXiv.2208.03299',
    openAccess: true,
    tags: ['few-shot', 'pretraining'],
  },
  {
    id: 'paper_graphrag',
    title: 'From Local to Global: A Graph RAG Approach to Query-Focused Summarisation',
    authors: ['Darren Edge', 'Ha Trinh', 'Newman Cheng', 'Jonathan Larson'],
    year: 2024,
    venue: 'arXiv preprint',
    citations: 528,
    relevance: 88,
    abstract:
      'GraphRAG builds an entity knowledge graph from source documents and pre-generates community summaries, enabling global sensemaking questions over an entire corpus.',
    keyFindings: [
      'Community summaries answer corpus-level questions that chunk retrieval cannot',
      'Graph indexing improves comprehensiveness and diversity of answers',
      'Token cost of global queries drops sharply with hierarchical summaries',
    ],
    methodologies: ['Entity graph extraction', 'Community detection', 'Map-reduce summarisation'],
    datasetsUsed: ['Podcast transcripts', 'News articles'],
    limitations: ['Indexing is LLM-expensive', 'Graph quality depends on extraction prompts'],
    codeUrl: 'https://github.com/microsoft/graphrag',
    pdfUrl: 'https://arxiv.org/pdf/2404.16130',
    doi: '10.48550/arXiv.2404.16130',
    openAccess: true,
    tags: ['graph', 'summarisation', 'sensemaking'],
  },
  {
    id: 'paper_ragas',
    title: 'RAGAS: Automated Evaluation of Retrieval Augmented Generation',
    authors: ['Shahul Es', 'Jithin James', 'Luis Espinosa-Anke', 'Steven Schockaert'],
    year: 2024,
    venue: 'EACL',
    citations: 389,
    relevance: 82,
    abstract:
      'We introduce a reference-free evaluation framework for retrieval augmented generation pipelines, scoring faithfulness, answer relevance and context relevance.',
    keyFindings: [
      'Reference-free metrics correlate well with human judgement',
      'Faithfulness and context relevance fail independently — measure both',
      'Enables continuous regression testing of RAG pipelines',
    ],
    methodologies: ['LLM-as-judge', 'Reference-free metrics', 'Statement decomposition'],
    datasetsUsed: ['WikiEval'],
    limitations: ['Judge model bias', 'Cost per evaluation run'],
    codeUrl: 'https://github.com/explodinggradients/ragas',
    pdfUrl: 'https://arxiv.org/pdf/2309.15217',
    doi: '10.48550/arXiv.2309.15217',
    openAccess: true,
    tags: ['evaluation', 'metrics', 'llm-as-judge'],
  },
  {
    id: 'paper_realm',
    title: 'REALM: Retrieval-Augmented Language Model Pre-Training',
    authors: ['Kelvin Guu', 'Kenton Lee', 'Zora Tung', 'Ming-Wei Chang'],
    year: 2020,
    venue: 'ICML',
    citations: 2914,
    relevance: 80,
    abstract:
      'REALM augments language model pre-training with a latent knowledge retriever, trained end-to-end with masked language modelling as the learning signal.',
    keyFindings: [
      'Retriever can be learned end-to-end without retrieval supervision',
      'Asynchronous index refresh makes end-to-end training tractable',
      'Interpretable: retrieved documents explain the prediction',
    ],
    methodologies: ['Latent retrieval', 'MLM pre-training', 'Asynchronous re-indexing'],
    datasetsUsed: ['Natural Questions', 'WebQuestions', 'CuratedTrec'],
    limitations: ['Costly pre-training loop', 'Superseded by later dual-encoder work'],
    codeUrl: 'https://github.com/google-research/language',
    pdfUrl: 'https://arxiv.org/pdf/2002.08909',
    doi: '10.48550/arXiv.2002.08909',
    openAccess: true,
    tags: ['pretraining', 'latent-retrieval', 'foundational'],
  },
  {
    id: 'paper_fid',
    title: 'Leveraging Passage Retrieval with Generative Models for Open Domain QA',
    authors: ['Gautier Izacard', 'Edouard Grave'],
    year: 2021,
    venue: 'EACL',
    citations: 1876,
    relevance: 78,
    abstract:
      'Fusion-in-Decoder processes passages independently in the encoder and jointly in the decoder, scaling gracefully with the number of retrieved passages.',
    keyFindings: [
      'Accuracy increases monotonically with retrieved passage count',
      'Encoder-independent processing keeps cost linear',
      'Simple architecture, state of the art at publication',
    ],
    methodologies: ['Fusion-in-decoder', 'T5 backbone'],
    datasetsUsed: ['Natural Questions', 'TriviaQA'],
    limitations: ['Memory heavy at high passage counts', 'No retrieval feedback loop'],
    codeUrl: 'https://github.com/facebookresearch/FiD',
    pdfUrl: 'https://arxiv.org/pdf/2007.01282',
    doi: '10.48550/arXiv.2007.01282',
    openAccess: true,
    tags: ['fusion-in-decoder', 'open-domain-qa'],
  },
  {
    id: 'paper_beir',
    title: 'BEIR: A Heterogeneous Benchmark for Zero-shot Evaluation of IR Models',
    authors: ['Nandan Thakur', 'Nils Reimers', 'Andreas Rücklé', 'Iryna Gurevych'],
    year: 2021,
    venue: 'NeurIPS Datasets & Benchmarks',
    citations: 1502,
    relevance: 76,
    abstract:
      'BEIR is a heterogeneous benchmark of 18 retrieval datasets spanning 9 task types, designed to measure zero-shot generalisation of retrieval models.',
    keyFindings: [
      'No single retriever wins across all domains',
      'BM25 remains a strong zero-shot baseline',
      'Re-ranking recovers most of the gap for dense models',
    ],
    methodologies: ['Benchmark construction', 'Zero-shot evaluation protocol'],
    datasetsUsed: ['BEIR'],
    limitations: ['English-centric', 'Sparse relevance judgements in some subsets'],
    codeUrl: 'https://github.com/beir-cellar/beir',
    pdfUrl: 'https://arxiv.org/pdf/2104.08663',
    doi: '10.48550/arXiv.2104.08663',
    openAccess: true,
    tags: ['benchmark', 'zero-shot', 'evaluation'],
  },
];

const VLM_PAPERS: Paper[] = [
  {
    id: 'paper_medclip',
    title: 'MedCLIP: Contrastive Learning from Unpaired Medical Images and Text',
    authors: ['Zifeng Wang', 'Zhenbang Wu', 'Dinesh Agarwal', 'Jimeng Sun'],
    year: 2022,
    venue: 'EMNLP',
    citations: 612,
    relevance: 93,
    abstract:
      'MedCLIP decouples images and texts for multimodal contrastive learning, scaling usable training pairs combinatorially and replacing the InfoNCE loss with a semantic matching loss.',
    keyFindings: [
      'Unpaired training data lifts usable supervision by an order of magnitude',
      'Semantic matching loss removes false negatives common in medical corpora',
      'Zero-shot classification beats supervised baselines with 10× less data',
    ],
    methodologies: ['Contrastive pre-training', 'Semantic matching loss', 'Knowledge extraction'],
    datasetsUsed: ['MIMIC-CXR', 'CheXpert', 'RSNA Pneumonia'],
    limitations: ['Chest X-ray centric', 'Sensitive to report template variation'],
    codeUrl: 'https://github.com/RyanWangZf/MedCLIP',
    pdfUrl: 'https://arxiv.org/pdf/2210.10163',
    doi: '10.48550/arXiv.2210.10163',
    openAccess: true,
    tags: ['medical', 'contrastive', 'vision-language'],
  },
  {
    id: 'paper_llava_med',
    title: 'LLaVA-Med: Training a Large Language-and-Vision Assistant for Biomedicine',
    authors: ['Chunyuan Li', 'Cliff Wong', 'Sheng Zhang', 'Jianfeng Gao'],
    year: 2023,
    venue: 'NeurIPS',
    citations: 754,
    relevance: 95,
    abstract:
      'A cost-efficient curriculum learning approach adapts a general-domain vision-language assistant to biomedicine in under fifteen hours of GPU time.',
    keyFindings: [
      'Curriculum alignment then instruction tuning beats end-to-end fine-tuning',
      'Strong open-ended biomedical visual conversation ability',
      'State of the art on three biomedical VQA datasets',
    ],
    methodologies: ['Curriculum learning', 'Instruction tuning', 'Self-instruct data generation'],
    datasetsUsed: ['PMC-15M', 'VQA-RAD', 'SLAKE'],
    limitations: ['Hallucination on rare pathologies', 'Not cleared for clinical use'],
    codeUrl: 'https://github.com/microsoft/LLaVA-Med',
    pdfUrl: 'https://arxiv.org/pdf/2306.00890',
    doi: '10.48550/arXiv.2306.00890',
    openAccess: true,
    tags: ['medical', 'instruction-tuning', 'vqa'],
  },
  {
    id: 'paper_sam_med',
    title: 'Segment Anything in Medical Images',
    authors: ['Jun Ma', 'Yuting He', 'Feifei Li', 'Bo Wang'],
    year: 2024,
    venue: 'Nature Communications',
    citations: 1108,
    relevance: 90,
    abstract:
      'MedSAM adapts a foundation segmentation model to medical imaging with a curated dataset of over one million image-mask pairs across ten modalities.',
    keyFindings: [
      'One model generalises across 10 imaging modalities and 30+ cancer types',
      'Prompt-based segmentation removes the per-task training loop',
      'Outperforms modality-specific U-Nets on most held-out tasks',
    ],
    methodologies: ['Foundation model fine-tuning', 'Prompt engineering', 'Large-scale curation'],
    datasetsUsed: ['MedSAM-1M', 'BraTS', 'AMOS'],
    limitations: ['Weak on very thin structures', '2D slice-wise inference on 3D volumes'],
    codeUrl: 'https://github.com/bowang-lab/MedSAM',
    pdfUrl: 'https://arxiv.org/pdf/2304.12306',
    doi: '10.1038/s41467-024-44824-z',
    openAccess: true,
    tags: ['segmentation', 'foundation-model', 'medical'],
  },
];

/* -------------------------------------------------------------------------- */
/* Datasets                                                                   */
/* -------------------------------------------------------------------------- */

const RAG_DATASETS: Dataset[] = [
  {
    id: 'ds_ms_marco',
    name: 'MS MARCO Passage Ranking',
    provider: 'Microsoft',
    description:
      'Large-scale passage ranking corpus built from real Bing queries — the default training set for dense retrievers.',
    modality: 'text',
    samples: 8_841_823,
    sizeLabel: '3.2 GB',
    license: 'MIT (non-commercial terms apply)',
    formats: ['TSV', 'JSONL', 'Parquet'],
    url: 'https://microsoft.github.io/msmarco/',
    downloadUrl: 'https://msmarco.z22.web.core.windows.net/',
    compatibility: 96,
    lastUpdated: daysAgo(212),
    usedInPapers: 7,
  },
  {
    id: 'ds_beir',
    name: 'BEIR Benchmark Suite',
    provider: 'UKP Lab',
    description:
      '18 heterogeneous retrieval datasets across 9 task types — the standard zero-shot generalisation harness.',
    modality: 'text',
    samples: 1_400_000,
    sizeLabel: '11 GB',
    license: 'Apache-2.0 (per-subset terms)',
    formats: ['JSONL', 'HuggingFace'],
    url: 'https://github.com/beir-cellar/beir',
    downloadUrl: 'https://huggingface.co/BeIR',
    compatibility: 94,
    lastUpdated: daysAgo(96),
    usedInPapers: 5,
  },
  {
    id: 'ds_nq',
    name: 'Natural Questions',
    provider: 'Google Research',
    description:
      'Real anonymised Google queries paired with Wikipedia pages and human-annotated long/short answers.',
    modality: 'text',
    samples: 323_045,
    sizeLabel: '42 GB',
    license: 'CC BY-SA 3.0',
    formats: ['JSONL', 'TFRecord'],
    url: 'https://ai.google.com/research/NaturalQuestions',
    downloadUrl: 'https://huggingface.co/datasets/natural_questions',
    compatibility: 91,
    lastUpdated: daysAgo(430),
    usedInPapers: 6,
  },
  {
    id: 'ds_hotpotqa',
    name: 'HotpotQA',
    provider: 'CMU / Stanford',
    description:
      'Multi-hop question answering with sentence-level supporting-fact supervision — the standard multi-hop probe.',
    modality: 'text',
    samples: 112_779,
    sizeLabel: '580 MB',
    license: 'CC BY-SA 4.0',
    formats: ['JSON'],
    url: 'https://hotpotqa.github.io/',
    downloadUrl: 'https://huggingface.co/datasets/hotpot_qa',
    compatibility: 88,
    lastUpdated: daysAgo(620),
    usedInPapers: 4,
  },
  {
    id: 'ds_scifact',
    name: 'SciFact',
    provider: 'Allen Institute for AI',
    description:
      'Scientific claim verification with abstract-level rationales — the closest public analogue to literature-grounded QA.',
    modality: 'text',
    samples: 5_183,
    sizeLabel: '46 MB',
    license: 'CC BY-NC 2.0',
    formats: ['JSONL'],
    url: 'https://github.com/allenai/scifact',
    downloadUrl: 'https://huggingface.co/datasets/allenai/scifact',
    compatibility: 92,
    lastUpdated: daysAgo(310),
    usedInPapers: 3,
  },
  {
    id: 'ds_qasper',
    name: 'QASPER',
    provider: 'Allen Institute for AI',
    description:
      'Question answering over full NLP papers, with answers grounded in specific paragraphs, tables and figures.',
    modality: 'text',
    samples: 5_049,
    sizeLabel: '120 MB',
    license: 'CC BY 4.0',
    formats: ['JSON'],
    url: 'https://allenai.org/data/qasper',
    downloadUrl: 'https://huggingface.co/datasets/allenai/qasper',
    compatibility: 90,
    lastUpdated: daysAgo(265),
    usedInPapers: 2,
  },
  {
    id: 'ds_pubmedqa',
    name: 'PubMedQA',
    provider: 'PubMed / Pittsburgh',
    description:
      'Biomedical research question answering with yes/no/maybe labels grounded in abstract conclusions.',
    modality: 'text',
    samples: 273_500,
    sizeLabel: '1.1 GB',
    license: 'MIT',
    formats: ['JSON'],
    url: 'https://pubmedqa.github.io/',
    downloadUrl: 'https://huggingface.co/datasets/qiaojin/PubMedQA',
    compatibility: 79,
    lastUpdated: daysAgo(520),
    usedInPapers: 2,
  },
  {
    id: 'ds_quality',
    name: 'QuALITY',
    provider: 'NYU ML² ',
    description:
      'Multiple-choice reading comprehension over long documents (~5k tokens), used to test hierarchical retrieval.',
    modality: 'text',
    samples: 6_737,
    sizeLabel: '89 MB',
    license: 'CC BY 4.0',
    formats: ['JSONL'],
    url: 'https://github.com/nyu-mll/quality',
    downloadUrl: 'https://huggingface.co/datasets/emozilla/quality',
    compatibility: 85,
    lastUpdated: daysAgo(395),
    usedInPapers: 2,
  },
  {
    id: 'ds_wikieval',
    name: 'WikiEval',
    provider: 'Exploding Gradients',
    description:
      'Reference-free RAG evaluation set pairing questions, contexts and answers with human faithfulness judgements.',
    modality: 'text',
    samples: 1_000,
    sizeLabel: '12 MB',
    license: 'Apache-2.0',
    formats: ['JSONL', 'HuggingFace'],
    url: 'https://huggingface.co/datasets/explodinggradients/WikiEval',
    downloadUrl: 'https://huggingface.co/datasets/explodinggradients/WikiEval',
    compatibility: 87,
    lastUpdated: daysAgo(140),
    usedInPapers: 1,
  },
];

const VLM_DATASETS: Dataset[] = [
  {
    id: 'ds_mimic_cxr',
    name: 'MIMIC-CXR-JPG',
    provider: 'MIT LCP / PhysioNet',
    description:
      '377k chest radiographs with free-text radiology reports — the backbone corpus for medical vision-language work.',
    modality: 'multimodal',
    samples: 377_110,
    sizeLabel: '558 GB',
    license: 'PhysioNet Credentialed Health Data',
    formats: ['JPG', 'CSV', 'DICOM'],
    url: 'https://physionet.org/content/mimic-cxr-jpg/',
    downloadUrl: null,
    compatibility: 95,
    lastUpdated: daysAgo(180),
    usedInPapers: 3,
  },
  {
    id: 'ds_chexpert',
    name: 'CheXpert',
    provider: 'Stanford ML Group',
    description:
      '224k chest radiographs labelled for 14 observations with explicit uncertainty labels.',
    modality: 'image',
    samples: 224_316,
    sizeLabel: '439 GB',
    license: 'Stanford research use',
    formats: ['JPG', 'CSV'],
    url: 'https://stanfordmlgroup.github.io/competitions/chexpert/',
    downloadUrl: null,
    compatibility: 92,
    lastUpdated: daysAgo(300),
    usedInPapers: 2,
  },
  {
    id: 'ds_vqa_rad',
    name: 'VQA-RAD',
    provider: 'NIH / NLM',
    description:
      'Clinician-generated visual question answer pairs over radiology images across modality, plane and abnormality.',
    modality: 'multimodal',
    samples: 3_515,
    sizeLabel: '380 MB',
    license: 'CC0 1.0',
    formats: ['JSON', 'PNG'],
    url: 'https://osf.io/89kps/',
    downloadUrl: 'https://huggingface.co/datasets/flaviagiammarino/vqa-rad',
    compatibility: 89,
    lastUpdated: daysAgo(410),
    usedInPapers: 2,
  },
  {
    id: 'ds_brats',
    name: 'BraTS 2024',
    provider: 'MICCAI / UPenn',
    description:
      'Multi-institutional multi-parametric MRI scans with expert glioma segmentation masks.',
    modality: 'image',
    samples: 2_040,
    sizeLabel: '92 GB',
    license: 'CC BY-NC-SA 4.0',
    formats: ['NIfTI'],
    url: 'https://www.synapse.org/brats',
    downloadUrl: null,
    compatibility: 84,
    lastUpdated: daysAgo(120),
    usedInPapers: 1,
  },
  {
    id: 'ds_amos',
    name: 'AMOS22',
    provider: 'MICCAI Challenge',
    description:
      '500 CT and 100 MRI abdominal scans with voxel-level annotation for 15 organs.',
    modality: 'image',
    samples: 600,
    sizeLabel: '46 GB',
    license: 'CC BY-NC-SA 4.0',
    formats: ['NIfTI'],
    url: 'https://amos22.grand-challenge.org/',
    downloadUrl: null,
    compatibility: 81,
    lastUpdated: daysAgo(220),
    usedInPapers: 1,
  },
  {
    id: 'ds_pmc15m',
    name: 'PMC-15M',
    provider: 'Microsoft Research',
    description:
      '15 million biomedical figure-caption pairs mined from PubMed Central open-access articles.',
    modality: 'multimodal',
    samples: 15_000_000,
    sizeLabel: '2.1 TB',
    license: 'PMC Open Access terms',
    formats: ['WebDataset', 'Parquet'],
    url: 'https://www.microsoft.com/en-us/research/project/biomedclip/',
    downloadUrl: null,
    compatibility: 88,
    lastUpdated: daysAgo(160),
    usedInPapers: 1,
  },
];

/* -------------------------------------------------------------------------- */
/* Tech stack                                                                 */
/* -------------------------------------------------------------------------- */

const RAG_STACK: TechStackRecommendation[] = [
  {
    id: 'tech_langgraph',
    name: 'LangGraph',
    category: 'orchestration',
    description: 'Stateful, cyclic agent graphs with checkpointing and human-in-the-loop breakpoints.',
    reason:
      'Your run needs parallel agents that rejoin at a synthesis node — a DAG-with-cycles engine models that directly, and checkpointing lets a failed agent resume without a full re-run.',
    compatibility: 96,
    maturity: 'stable',
    language: 'Python',
    license: 'MIT',
    stars: 14_800,
    docsUrl: 'https://langchain-ai.github.io/langgraph/',
    alternatives: ['CrewAI', 'AutoGen', 'Temporal'],
  },
  {
    id: 'tech_qdrant',
    name: 'Qdrant',
    category: 'vector_db',
    description: 'Rust vector database with payload filtering, quantisation and hybrid search.',
    reason:
      'Metadata filtering by year and venue is a first-class query here, and scalar quantisation keeps a 5M-chunk index inside a single node.',
    compatibility: 94,
    maturity: 'stable',
    language: 'Rust',
    license: 'Apache-2.0',
    stars: 24_600,
    docsUrl: 'https://qdrant.tech/documentation/',
    alternatives: ['Weaviate', 'Milvus', 'pgvector'],
  },
  {
    id: 'tech_faiss',
    name: 'FAISS',
    category: 'vector_db',
    description: 'In-process similarity search library with IVF, HNSW and PQ indexes.',
    reason:
      'Zero-dependency local development path — matches your existing VECTOR_DB_TYPE=faiss default before Qdrant is provisioned.',
    compatibility: 87,
    maturity: 'industry_standard',
    language: 'C++/Python',
    license: 'MIT',
    stars: 33_100,
    docsUrl: 'https://faiss.ai/',
    alternatives: ['ScaNN', 'Annoy', 'hnswlib'],
  },
  {
    id: 'tech_sbert',
    name: 'sentence-transformers',
    category: 'model',
    description: 'Bi-encoder and cross-encoder embedding models with a training toolkit.',
    reason:
      'Gives you both the retrieval encoder and the re-ranker in one dependency; BGE and E5 checkpoints load without code changes.',
    compatibility: 93,
    maturity: 'industry_standard',
    language: 'Python',
    license: 'Apache-2.0',
    stars: 16_200,
    docsUrl: 'https://sbert.net/',
    alternatives: ['OpenAI embeddings', 'Cohere Embed', 'Voyage AI'],
  },
  {
    id: 'tech_vllm',
    name: 'vLLM',
    category: 'serving',
    description: 'High-throughput LLM inference with PagedAttention and continuous batching.',
    reason:
      'Synthesis over 40+ retrieved passages is throughput-bound; continuous batching roughly triples tokens/sec versus naive HF serving.',
    compatibility: 89,
    maturity: 'stable',
    language: 'Python/CUDA',
    license: 'Apache-2.0',
    stars: 31_400,
    docsUrl: 'https://docs.vllm.ai/',
    alternatives: ['TGI', 'TensorRT-LLM', 'Ollama'],
  },
  {
    id: 'tech_ragas',
    name: 'Ragas',
    category: 'monitoring',
    description: 'Reference-free RAG evaluation: faithfulness, answer and context relevance.',
    reason:
      'Faithfulness regressions are the failure mode this pipeline is most exposed to — wire it into CI so retrieval changes are gated.',
    compatibility: 91,
    maturity: 'emerging',
    language: 'Python',
    license: 'Apache-2.0',
    stars: 8_900,
    docsUrl: 'https://docs.ragas.io/',
    alternatives: ['TruLens', 'DeepEval', 'Phoenix'],
  },
  {
    id: 'tech_unstructured',
    name: 'Unstructured',
    category: 'data',
    description: 'Document partitioning for PDF, HTML and Office formats with layout awareness.',
    reason:
      'Academic PDFs carry two-column layouts, tables and equations — naive text extraction destroys the reading order your chunker depends on.',
    compatibility: 86,
    maturity: 'stable',
    language: 'Python',
    license: 'Apache-2.0',
    stars: 12_300,
    docsUrl: 'https://docs.unstructured.io/',
    alternatives: ['PyMuPDF', 'GROBID', 'Docling'],
  },
  {
    id: 'tech_langfuse',
    name: 'Langfuse',
    category: 'monitoring',
    description: 'Open-source LLM observability: traces, cost accounting and evaluation runs.',
    reason:
      'Six agents per run means per-agent token attribution is the only way to control cost — trace-level accounting gives you that for free.',
    compatibility: 84,
    maturity: 'stable',
    language: 'TypeScript',
    license: 'MIT',
    stars: 9_700,
    docsUrl: 'https://langfuse.com/docs',
    alternatives: ['LangSmith', 'Arize Phoenix', 'Helicone'],
  },
  {
    id: 'tech_fastapi',
    name: 'FastAPI',
    category: 'framework',
    description: 'Async Python API framework with Pydantic validation and OpenAPI generation.',
    reason:
      'Already your backend framework — streaming agent events over SSE needs no additional dependency.',
    compatibility: 98,
    maturity: 'industry_standard',
    language: 'Python',
    license: 'MIT',
    stars: 82_400,
    docsUrl: 'https://fastapi.tiangolo.com/',
    alternatives: ['Litestar', 'Django Ninja', 'Flask'],
  },
  {
    id: 'tech_celery',
    name: 'Celery + Redis',
    category: 'orchestration',
    description: 'Distributed task queue for long-running background jobs.',
    reason:
      'Deep-dive runs exceed any sane HTTP timeout; the queue is what makes the run resumable and the progress stream possible.',
    compatibility: 90,
    maturity: 'industry_standard',
    language: 'Python',
    license: 'BSD-3-Clause',
    stars: 25_100,
    docsUrl: 'https://docs.celeryq.dev/',
    alternatives: ['Dramatiq', 'RQ', 'Arq'],
  },
];

const VLM_STACK: TechStackRecommendation[] = [
  {
    id: 'tech_monai',
    name: 'MONAI',
    category: 'framework',
    description: 'PyTorch framework for medical imaging with domain transforms and pretrained bundles.',
    reason:
      'DICOM/NIfTI IO, intensity normalisation and sliding-window inference are solved here — rebuilding them is weeks of avoidable work.',
    compatibility: 97,
    maturity: 'stable',
    language: 'Python',
    license: 'Apache-2.0',
    stars: 6_400,
    docsUrl: 'https://docs.monai.io/',
    alternatives: ['nnU-Net', 'TorchIO', 'MedicalTorch'],
  },
  {
    id: 'tech_biomedclip',
    name: 'BioMedCLIP',
    category: 'model',
    description: 'Vision-language foundation model pre-trained on 15M biomedical figure-caption pairs.',
    reason:
      'Strongest open biomedical image/text encoder; usable zero-shot before any labelled data exists on your side.',
    compatibility: 92,
    maturity: 'emerging',
    language: 'Python',
    license: 'MIT',
    stars: 2_100,
    docsUrl: 'https://huggingface.co/microsoft/BiomedCLIP-PubMedBERT_256-vit_base_patch16_224',
    alternatives: ['MedCLIP', 'PubMedCLIP', 'OpenCLIP'],
  },
  {
    id: 'tech_triton',
    name: 'NVIDIA Triton',
    category: 'serving',
    description: 'Multi-framework inference server with dynamic batching and model ensembles.',
    reason:
      '3D volume inference is latency-sensitive and GPU-bound; ensembles let pre/post-processing run server-side instead of in the client.',
    compatibility: 85,
    maturity: 'industry_standard',
    language: 'C++',
    license: 'BSD-3-Clause',
    stars: 8_600,
    docsUrl: 'https://docs.nvidia.com/deeplearning/triton-inference-server/',
    alternatives: ['TorchServe', 'KServe', 'BentoML'],
  },
];

/* -------------------------------------------------------------------------- */
/* Roadmap                                                                    */
/* -------------------------------------------------------------------------- */

const RAG_ROADMAP: RoadmapPhase[] = [
  {
    id: 'phase_1',
    order: 1,
    title: 'Corpus ingestion & chunking',
    summary:
      'Build a reproducible ingestion path from PDF to layout-aware chunks with citation metadata preserved end to end.',
    durationLabel: 'Week 1–2',
    risk: 'low',
    dependsOn: [],
    stack: ['Unstructured', 'FastAPI', 'MinIO'],
    deliverables: [
      'Ingestion service with idempotent re-runs',
      'Chunk schema with section + page provenance',
      'Fixture corpus of 200 papers for regression tests',
    ],
    tasks: [
      { id: 't1_1', title: 'Wire Unstructured PDF partitioning', done: true, owner: 'Backend', estimateHours: 12 },
      { id: 't1_2', title: 'Preserve section headers and page numbers in chunk metadata', done: true, owner: 'Backend', estimateHours: 10 },
      { id: 't1_3', title: 'Deduplicate near-identical chunks with MinHash', done: false, owner: 'Backend', estimateHours: 8 },
      { id: 't1_4', title: 'Store raw PDFs in MinIO with content-addressed keys', done: false, owner: 'Platform', estimateHours: 6 },
    ],
  },
  {
    id: 'phase_2',
    order: 2,
    title: 'Hybrid retrieval layer',
    summary:
      'Combine BM25 and dense retrieval with a cross-encoder re-ranker, behind a single retrieval interface.',
    durationLabel: 'Week 3–4',
    risk: 'medium',
    dependsOn: ['phase_1'],
    stack: ['Qdrant', 'sentence-transformers', 'FAISS'],
    deliverables: [
      'Retriever interface with pluggable backends',
      'Hybrid fusion with tuned RRF weights',
      'nDCG@10 baseline recorded on SciFact',
    ],
    tasks: [
      { id: 't2_1', title: 'Provision Qdrant collection with payload indexes', done: true, owner: 'Platform', estimateHours: 6 },
      { id: 't2_2', title: 'Benchmark BGE-large vs E5-mistral on the fixture set', done: false, owner: 'Research', estimateHours: 16 },
      { id: 't2_3', title: 'Implement reciprocal rank fusion', done: false, owner: 'Backend', estimateHours: 10 },
      { id: 't2_4', title: 'Add cross-encoder re-ranking for the top 50', done: false, owner: 'Research', estimateHours: 12 },
    ],
  },
  {
    id: 'phase_3',
    order: 3,
    title: 'Multi-agent orchestration',
    summary:
      'Model the run as a LangGraph state machine with parallel branches, checkpointing and per-agent budgets.',
    durationLabel: 'Week 5–7',
    risk: 'high',
    dependsOn: ['phase_2'],
    stack: ['LangGraph', 'Celery', 'Redis'],
    deliverables: [
      'Agent graph with four parallel branches and one join',
      'Server-sent progress stream consumed by the workspace UI',
      'Per-agent token budget with hard cut-off',
    ],
    tasks: [
      { id: 't3_1', title: 'Define graph nodes and shared state schema', done: false, owner: 'Backend', estimateHours: 14 },
      { id: 't3_2', title: 'Add checkpointer so a failed branch resumes independently', done: false, owner: 'Backend', estimateHours: 12 },
      { id: 't3_3', title: 'Stream agent events over SSE', done: false, owner: 'Backend', estimateHours: 10 },
      { id: 't3_4', title: 'Enforce per-agent token and wall-clock budgets', done: false, owner: 'Platform', estimateHours: 8 },
    ],
  },
  {
    id: 'phase_4',
    order: 4,
    title: 'Synthesis, citations & export',
    summary:
      'Generate the synopsis with verifiable inline citations and render it to PDF, DOCX and Markdown.',
    durationLabel: 'Week 8–9',
    risk: 'medium',
    dependsOn: ['phase_3'],
    stack: ['Claude Opus 4', 'WeasyPrint', 'python-docx'],
    deliverables: [
      'Synopsis generator with citation verification pass',
      'Three export renderers sharing one document model',
      'Citation style switcher (APA / IEEE / MLA)',
    ],
    tasks: [
      { id: 't4_1', title: 'Constrain generation to retrieved-span citations only', done: false, owner: 'Research', estimateHours: 16 },
      { id: 't4_2', title: 'Post-generation citation verification against the index', done: false, owner: 'Research', estimateHours: 12 },
      { id: 't4_3', title: 'Build the shared export document model', done: false, owner: 'Backend', estimateHours: 14 },
    ],
  },
  {
    id: 'phase_5',
    order: 5,
    title: 'Evaluation & production hardening',
    summary:
      'Gate every retrieval or prompt change behind an automated faithfulness and relevance suite.',
    durationLabel: 'Week 10–12',
    risk: 'low',
    dependsOn: ['phase_4'],
    stack: ['Ragas', 'Langfuse', 'Prometheus'],
    deliverables: [
      'CI evaluation suite with fixed seeds',
      'Cost and latency dashboards per agent',
      'On-call runbook for agent failure modes',
    ],
    tasks: [
      { id: 't5_1', title: 'Wire Ragas faithfulness + context relevance into CI', done: false, owner: 'Research', estimateHours: 12 },
      { id: 't5_2', title: 'Emit per-agent traces to Langfuse', done: false, owner: 'Platform', estimateHours: 8 },
      { id: 't5_3', title: 'Grafana dashboards for cost, latency and queue depth', done: false, owner: 'Platform', estimateHours: 10 },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Synopsis                                                                   */
/* -------------------------------------------------------------------------- */

const RAG_SYNOPSIS: Synopsis = {
  id: 'syn_rag_1',
  title: 'Retrieval-Augmented Generation for Scientific Literature: State of the Art and Implementation Path',
  abstract:
    'This synopsis reviews 32 papers published between 2020 and 2024 on retrieval-augmented generation, with a focus on applying it to scientific literature. Three architectural generations are identified — static retrieve-then-read, adaptive self-reflective retrieval, and structure-aware hierarchical or graph retrieval. Evidence converges on two conclusions: retrieval quality, not generator size, dominates end-to-end factuality; and flat chunking is the binding constraint for multi-hop scientific questions. A five-phase implementation path is proposed, anchored on hybrid retrieval with cross-encoder re-ranking and continuous faithfulness evaluation.',
  wordCount: 2410,
  readingMinutes: 11,
  generatedAt: minutesAgo(46),
  model: 'Claude Opus 4',
  citations: [
    { id: 'c1', marker: '1', paperId: 'paper_rag_lewis', title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks', authors: 'Lewis et al.', year: 2020, url: 'https://arxiv.org/abs/2005.11401' },
    { id: 'c2', marker: '2', paperId: 'paper_dpr', title: 'Dense Passage Retrieval for Open-Domain Question Answering', authors: 'Karpukhin et al.', year: 2020, url: 'https://arxiv.org/abs/2004.04906' },
    { id: 'c3', marker: '3', paperId: 'paper_colbert', title: 'ColBERTv2: Effective and Efficient Retrieval via Lightweight Late Interaction', authors: 'Santhanam et al.', year: 2022, url: 'https://arxiv.org/abs/2112.01488' },
    { id: 'c4', marker: '4', paperId: 'paper_self_rag', title: 'Self-RAG: Learning to Retrieve, Generate and Critique through Self-Reflection', authors: 'Asai et al.', year: 2023, url: 'https://arxiv.org/abs/2310.11511' },
    { id: 'c5', marker: '5', paperId: 'paper_raptor', title: 'RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval', authors: 'Sarthi et al.', year: 2024, url: 'https://arxiv.org/abs/2401.18059' },
    { id: 'c6', marker: '6', paperId: 'paper_graphrag', title: 'From Local to Global: A Graph RAG Approach to Query-Focused Summarisation', authors: 'Edge et al.', year: 2024, url: 'https://arxiv.org/abs/2404.16130' },
    { id: 'c7', marker: '7', paperId: 'paper_ragas', title: 'RAGAS: Automated Evaluation of Retrieval Augmented Generation', authors: 'Es et al.', year: 2024, url: 'https://arxiv.org/abs/2309.15217' },
    { id: 'c8', marker: '8', paperId: 'paper_beir', title: 'BEIR: A Heterogeneous Benchmark for Zero-shot Evaluation of IR Models', authors: 'Thakur et al.', year: 2021, url: 'https://arxiv.org/abs/2104.08663' },
  ],
  sections: [
    {
      id: 'sec_exec',
      heading: 'Executive Summary',
      level: 2,
      markdown: `Retrieval-augmented generation has moved from a single architecture to a **design space**. Across the 32 papers reviewed, three generations are clearly separable:

1. **Retrieve-then-read (2020–2021).** A dense retriever feeds a fixed number of passages to a generator [1][2]. Simple, strong, and still the right default for narrow corpora.
2. **Adaptive and self-reflective retrieval (2022–2023).** The model decides *whether* and *what* to retrieve, and critiques its own output [4]. Cuts cost on easy queries and raises factuality on hard ones.
3. **Structure-aware retrieval (2024–).** Hierarchical trees [5] and entity graphs [6] restore the document structure that flat chunking destroys.

> The decisive finding across all three generations: **retrieval quality dominates generator quality**. A stronger generator on weaker retrieval loses to the reverse in every head-to-head comparison in the corpus.

For scientific literature specifically, two properties break the naive pipeline — questions are frequently multi-hop across papers, and answers must be attributable to a specific span. Both point at the same mitigation: structure-aware indexing plus a verification pass over generated citations.`,
    },
    {
      id: 'sec_landscape',
      heading: 'Research Landscape',
      level: 2,
      markdown: `The corpus clusters into four research threads of unequal maturity.

| Thread | Papers | Maturity | Representative work |
| --- | --- | --- | --- |
| Dense retrieval | 11 | Industry standard | DPR [2], ColBERTv2 [3] |
| Generation architecture | 9 | Stable | RAG [1], Fusion-in-Decoder |
| Adaptive / reflective | 6 | Emerging | Self-RAG [4] |
| Structure-aware | 6 | Early | RAPTOR [5], GraphRAG [6] |

Citation velocity is concentrated: the two foundational retrieval papers [1][2] account for roughly 44% of all citations in the corpus, while the structure-aware thread — the most relevant one for this objective — is under two years old and has yet to converge on a shared benchmark.

### Where the field agrees

- Hybrid sparse + dense retrieval beats either alone in zero-shot settings [8].
- Cross-encoder re-ranking recovers most of the gap between a general and a domain-tuned retriever.
- Faithfulness must be measured separately from answer relevance; they fail independently [7].

### Where it does not

Chunking strategy remains unsettled. Fixed-size chunking is the most reported baseline, but every structure-aware paper in the corpus reports it as their strongest ablation loss — between 8 and 20 points on multi-hop sets.`,
    },
    {
      id: 'sec_gaps',
      heading: 'Identified Research Gaps',
      level: 2,
      markdown: `Four gaps are visible where the corpus is thin relative to the demands of scientific literature.

**1. Cross-document reasoning is under-benchmarked.** HotpotQA and QuALITY test multi-hop within a curated set; no public benchmark tests reasoning across an open corpus of papers with conflicting findings.

**2. Citation verification is largely unaddressed.** Only two papers in the corpus verify that generated citations actually support the claim. For a research assistant this is the *primary* correctness requirement, not a secondary metric.

**3. Index freshness has no accepted protocol.** Every system assumes a static index; preprint corpora change daily. Incremental re-indexing cost is reported in none of the reviewed work.

**4. Tables and figures are dropped.** Scientific claims frequently live in a table cell. Layout-aware ingestion exists, but no reviewed retrieval method indexes tabular content as a first-class unit.`,
    },
    {
      id: 'sec_method',
      heading: 'Recommended Methodology',
      level: 2,
      markdown: `Based on the evidence, the recommended architecture is deliberately conservative in its retrieval core and selective about where it adopts newer ideas.

\`\`\`text
PDF → layout-aware partition → section-scoped chunks
                                   ↓
        ┌────────── BM25 ──────────┤
        │                          ├── RRF fusion → cross-encoder re-rank → top-8
        └───── dense (BGE-large) ──┤
                                   ↓
                       synthesis with span-constrained citation
                                   ↓
                    citation verification against the index
\`\`\`

**Why hybrid rather than pure dense.** BEIR shows no single retriever wins across domains [8], and scientific vocabulary is exactly the exact-match-heavy case where BM25 stays competitive.

**Why cross-encoder re-ranking.** It is the cheapest single intervention with a consistently reported gain, and it is model-agnostic — it survives a retriever swap.

**Where to adopt structure-aware retrieval.** Add RAPTOR-style hierarchical summaries [5] only after the hybrid baseline is measured. It is the largest gain available for multi-hop questions, and also the largest index-construction cost in the corpus.`,
    },
    {
      id: 'sec_risks',
      heading: 'Risks & Mitigations',
      level: 2,
      markdown: `| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Hallucinated citations | High | Severe | Span-constrained generation + post-hoc verification pass |
| Index construction cost (hierarchical) | Medium | Moderate | Build tree summaries for the top 20% most-cited papers only |
| Retriever domain drift | Medium | Moderate | Pin embedding model version; re-benchmark on SciFact per release |
| Evaluation-set overfitting | Medium | Moderate | Hold out a rotating 20% of the fixture corpus |
| LLM provider rate limits | High | Minor | Per-agent budgets and a queued retry path already in the design |`,
    },
    {
      id: 'sec_conclusion',
      heading: 'Conclusion',
      level: 2,
      markdown: `The literature supports a clear, low-variance path: **hybrid retrieval with cross-encoder re-ranking, span-constrained synthesis, and continuous faithfulness evaluation.** Structure-aware retrieval is the highest-upside addition but should follow, not precede, a measured baseline.

The two gaps most worth owning are citation verification and cross-document reasoning over conflicting findings — both are under-served by the current literature and both are directly on the critical path for a research assistant product.`,
    },
  ],
};

/* -------------------------------------------------------------------------- */
/* Sessions                                                                   */
/* -------------------------------------------------------------------------- */

const OWNER = 'Dr. Aria Menon';

export const SESSION_DETAILS: ResearchSessionDetail[] = [
  {
    id: 'rs_001',
    title: 'Retrieval-Augmented Generation for Scientific Literature',
    objective:
      'Map the current state of the art in RAG for academic corpora, identify unresolved research gaps, and produce an implementation path for a citation-faithful research assistant.',
    domain: 'nlp',
    status: 'completed',
    depth: 'deep_dive',
    progress: 100,
    tags: ['rag', 'retrieval', 'llm', 'citations'],
    starred: true,
    createdAt: hoursAgo(2),
    updatedAt: minutesAgo(46),
    completedAt: minutesAgo(46),
    owner: OWNER,
    model: { provider: 'anthropic', model: 'claude-opus-4', temperature: 0.3, maxTokens: 8192 },
    filters: {
      yearFrom: 2019,
      yearTo: 2025,
      paperLimit: 60,
      minCitations: 25,
      includePreprints: true,
      includeDatasets: true,
      includeCodeOnly: false,
      sources: ['arXiv', 'Semantic Scholar', 'OpenAlex', 'ACM Digital Library'],
    },
    agents: completedAgents(),
    metrics: {
      papersAnalyzed: 32,
      datasetsFound: 9,
      webSources: 26,
      tokensUsed: 193_770,
      durationSeconds: 1_042,
      confidence: 94,
    },
    synopsis: RAG_SYNOPSIS,
    papers: RAG_PAPERS,
    datasets: RAG_DATASETS,
    techStack: RAG_STACK,
    roadmap: RAG_ROADMAP,
  },
  {
    id: 'rs_002',
    title: 'Multimodal Vision-Language Models for Medical Imaging',
    objective:
      'Evaluate whether open vision-language foundation models are ready for radiology triage support, and identify the datasets and serving stack required.',
    domain: 'computer_vision',
    status: 'in_progress',
    depth: 'standard',
    progress: 58,
    tags: ['multimodal', 'medical', 'foundation-models'],
    starred: false,
    createdAt: minutesAgo(9),
    updatedAt: minutesAgo(1),
    completedAt: null,
    owner: OWNER,
    model: { provider: 'gemini', model: 'gemini-1.5-pro', temperature: 0.4, maxTokens: 8192 },
    filters: {
      yearFrom: 2021,
      yearTo: 2025,
      paperLimit: 40,
      minCitations: 10,
      includePreprints: true,
      includeDatasets: true,
      includeCodeOnly: true,
      sources: ['arXiv', 'PubMed', 'Semantic Scholar'],
    },
    agents: runningAgents(),
    metrics: {
      papersAnalyzed: 31,
      datasetsFound: 6,
      webSources: 14,
      tokensUsed: 68_240,
      durationSeconds: 512,
      confidence: 71,
    },
    synopsis: null,
    papers: VLM_PAPERS,
    datasets: VLM_DATASETS,
    techStack: VLM_STACK,
    roadmap: [],
  },
  {
    id: 'rs_003',
    title: 'Differential Privacy Guarantees in Federated Learning',
    objective:
      'Compare formal privacy guarantees across federated aggregation schemes and quantify the accuracy cost at practical epsilon values.',
    domain: 'security',
    status: 'failed',
    depth: 'standard',
    progress: 41,
    tags: ['federated-learning', 'privacy', 'differential-privacy'],
    starred: false,
    createdAt: hoursAgo(30),
    updatedAt: hoursAgo(29),
    completedAt: null,
    owner: OWNER,
    model: { provider: 'openai', model: 'gpt-4-turbo-preview', temperature: 0.2, maxTokens: 4096 },
    filters: {
      yearFrom: 2018,
      yearTo: 2025,
      paperLimit: 35,
      minCitations: 20,
      includePreprints: false,
      includeDatasets: false,
      includeCodeOnly: false,
      sources: ['arXiv', 'IEEE Xplore', 'ACM Digital Library'],
    },
    agents: failedAgents(),
    metrics: {
      papersAnalyzed: 22,
      datasetsFound: 0,
      webSources: 3,
      tokensUsed: 36_400,
      durationSeconds: 388,
      confidence: 0,
    },
    synopsis: null,
    papers: [],
    datasets: [],
    techStack: [],
    roadmap: [],
  },
];

/** Lighter-weight library entries so the library grid has real volume. */
const LIBRARY_SEEDS: {
  title: string;
  objective: string;
  domain: ResearchSession['domain'];
  status: ResearchSession['status'];
  depth: ResearchSession['depth'];
  tags: string[];
  papers: number;
  daysOld: number;
  starred: boolean;
}[] = [
  {
    title: 'Sparse Mixture-of-Experts Routing at Inference Time',
    objective: 'Assess routing stability and serving cost of sparse MoE architectures versus dense equivalents.',
    domain: 'machine_learning',
    status: 'completed',
    depth: 'deep_dive',
    tags: ['moe', 'efficiency', 'serving'],
    papers: 44,
    daysOld: 2,
    starred: true,
  },
  {
    title: 'Sim-to-Real Transfer for Dexterous Manipulation',
    objective: 'Survey domain randomisation and residual policy learning for robotic hands.',
    domain: 'robotics',
    status: 'completed',
    depth: 'standard',
    tags: ['sim2real', 'manipulation', 'rl'],
    papers: 28,
    daysOld: 4,
    starred: false,
  },
  {
    title: 'Post-Quantum Signatures in TLS 1.3 Handshakes',
    objective: 'Quantify handshake size and latency cost of NIST PQC signature schemes in production TLS.',
    domain: 'security',
    status: 'completed',
    depth: 'standard',
    tags: ['pqc', 'tls', 'benchmarks'],
    papers: 19,
    daysOld: 6,
    starred: false,
  },
  {
    title: 'Protein Structure Prediction Beyond AlphaFold2',
    objective: 'Compare successor architectures on multimer and disordered-region accuracy.',
    domain: 'bioinformatics',
    status: 'completed',
    depth: 'deep_dive',
    tags: ['protein-folding', 'structural-biology'],
    papers: 51,
    daysOld: 9,
    starred: true,
  },
  {
    title: 'Serverless Cold Start Mitigation Strategies',
    objective: 'Catalogue snapshot, pre-warming and unikernel approaches with measured p99 impact.',
    domain: 'systems',
    status: 'completed',
    depth: 'quick',
    tags: ['serverless', 'latency', 'infrastructure'],
    papers: 14,
    daysOld: 12,
    starred: false,
  },
  {
    title: 'Trust Calibration in AI-Assisted Decision Making',
    objective: 'Review how explanation design changes reliance behaviour in expert users.',
    domain: 'hci',
    status: 'completed',
    depth: 'standard',
    tags: ['trust', 'explainability', 'user-studies'],
    papers: 33,
    daysOld: 15,
    starred: false,
  },
  {
    title: 'Error Mitigation on NISQ-Era Quantum Devices',
    objective: 'Compare zero-noise extrapolation and probabilistic error cancellation at realistic circuit depths.',
    domain: 'quantum',
    status: 'archived',
    depth: 'deep_dive',
    tags: ['nisq', 'error-mitigation'],
    papers: 37,
    daysOld: 21,
    starred: false,
  },
  {
    title: 'Long-Context Attention: Linear and Sub-Quadratic Variants',
    objective: 'Evaluate whether sub-quadratic attention variants retain recall at 128k+ context.',
    domain: 'machine_learning',
    status: 'completed',
    depth: 'deep_dive',
    tags: ['attention', 'long-context', 'efficiency'],
    papers: 46,
    daysOld: 26,
    starred: true,
  },
  {
    title: 'Speech Foundation Models for Low-Resource Languages',
    objective: 'Identify transfer strategies that work with under 10 hours of labelled audio.',
    domain: 'nlp',
    status: 'completed',
    depth: 'standard',
    tags: ['speech', 'low-resource', 'transfer-learning'],
    papers: 24,
    daysOld: 33,
    starred: false,
  },
];

function seedToSession(
  seed: (typeof LIBRARY_SEEDS)[number],
  index: number,
): ResearchSession {
  return {
    id: `rs_1${String(index + 10)}`,
    title: seed.title,
    objective: seed.objective,
    domain: seed.domain,
    status: seed.status,
    depth: seed.depth,
    progress: seed.status === 'completed' || seed.status === 'archived' ? 100 : 62,
    tags: seed.tags,
    starred: seed.starred,
    createdAt: daysAgo(seed.daysOld),
    updatedAt: daysAgo(seed.daysOld - 0.2),
    completedAt: daysAgo(seed.daysOld - 0.2),
    owner: OWNER,
    model:
      index % 3 === 0
        ? { provider: 'openai', model: 'gpt-4-turbo-preview', temperature: 0.3, maxTokens: 8192 }
        : index % 3 === 1
          ? { provider: 'anthropic', model: 'claude-sonnet-4', temperature: 0.3, maxTokens: 8192 }
          : { provider: 'gemini', model: 'gemini-1.5-pro', temperature: 0.35, maxTokens: 8192 },
    filters: {
      yearFrom: 2019,
      yearTo: 2025,
      paperLimit: seed.papers + 10,
      minCitations: 15,
      includePreprints: true,
      includeDatasets: true,
      includeCodeOnly: false,
      sources: ['arXiv', 'Semantic Scholar'],
    },
    agents: completedAgents(),
    metrics: {
      papersAnalyzed: seed.papers,
      datasetsFound: 3 + (index % 5),
      webSources: 12 + index * 2,
      tokensUsed: 60_000 + index * 9_400,
      durationSeconds: 400 + index * 65,
      confidence: 82 + (index % 12),
    },
  };
}

/** The library list carries the session shell without the heavy payload. */
function stripDetail(detail: ResearchSessionDetail): ResearchSession {
  return {
    id: detail.id,
    title: detail.title,
    objective: detail.objective,
    domain: detail.domain,
    status: detail.status,
    depth: detail.depth,
    progress: detail.progress,
    tags: detail.tags,
    starred: detail.starred,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
    completedAt: detail.completedAt,
    owner: detail.owner,
    model: detail.model,
    filters: detail.filters,
    agents: detail.agents,
    metrics: detail.metrics,
  };
}

export const SESSIONS: ResearchSession[] = [
  ...SESSION_DETAILS.map(stripDetail),
  ...LIBRARY_SEEDS.map(seedToSession),
];

/* -------------------------------------------------------------------------- */
/* Dashboard                                                                  */
/* -------------------------------------------------------------------------- */

export const KPIS: KpiMetric[] = [
  {
    id: 'kpi_researches',
    label: 'Total researches',
    value: 128,
    unit: null,
    deltaPct: 12.4,
    direction: 'up',
    upIsGood: true,
    comparisonLabel: 'vs. last 30 days',
    spark: [62, 68, 71, 69, 78, 84, 88, 94, 101, 108, 119, 128],
  },
  {
    id: 'kpi_papers',
    label: 'Papers analysed',
    value: 4_182,
    unit: null,
    deltaPct: 23.1,
    direction: 'up',
    upIsGood: true,
    comparisonLabel: 'vs. last 30 days',
    spark: [1820, 2010, 2260, 2390, 2610, 2880, 3040, 3310, 3520, 3740, 3960, 4182],
  },
  {
    id: 'kpi_synopses',
    label: 'Synopses generated',
    value: 96,
    unit: null,
    deltaPct: 8.7,
    direction: 'up',
    upIsGood: true,
    comparisonLabel: 'vs. last 30 days',
    spark: [42, 48, 51, 55, 58, 63, 68, 74, 79, 85, 91, 96],
  },
  {
    id: 'kpi_agents',
    label: 'Active agents',
    value: 3,
    unit: null,
    deltaPct: -2.5,
    direction: 'down',
    upIsGood: true,
    comparisonLabel: 'vs. 1 hour ago',
    spark: [5, 6, 4, 5, 7, 6, 8, 6, 5, 4, 4, 3],
  },
];

export const ACTIVITY: ActivityItem[] = SESSIONS.slice(0, 8).map((session) => ({
  id: `act_${session.id}`,
  sessionId: session.id,
  title: session.title,
  domain: session.domain,
  status: session.status,
  progress: session.progress,
  updatedAt: session.updatedAt,
  papers: session.metrics.papersAnalyzed,
  depth: session.depth,
}));

export const SYSTEM_HEALTH: SystemHealth = {
  services: [
    { id: 'svc_api', name: 'FastAPI Gateway', state: 'operational', latencyMs: 84, uptimePct: 99.98 },
    { id: 'svc_pg', name: 'PostgreSQL', state: 'operational', latencyMs: 6, uptimePct: 99.99 },
    { id: 'svc_redis', name: 'Redis Queue', state: 'operational', latencyMs: 2, uptimePct: 99.99 },
    { id: 'svc_vector', name: 'Qdrant Vector Store', state: 'degraded', latencyMs: 412, uptimePct: 99.42 },
    { id: 'svc_minio', name: 'MinIO Object Store', state: 'operational', latencyMs: 31, uptimePct: 99.95 },
    { id: 'svc_search', name: 'Web Search Provider', state: 'down', latencyMs: 0, uptimePct: 97.10 },
  ],
  agents: [
    { key: 'paper_search', name: 'Paper Search', successRate: 98.4, avgRuntimeSeconds: 142, runsToday: 61, queueDepth: 2 },
    { key: 'internet_research', name: 'Internet Research', successRate: 86.2, avgRuntimeSeconds: 208, runsToday: 58, queueDepth: 5 },
    { key: 'dataset', name: 'Dataset', successRate: 96.9, avgRuntimeSeconds: 96, runsToday: 54, queueDepth: 1 },
    { key: 'tech_stack', name: 'Tech Stack', successRate: 97.8, avgRuntimeSeconds: 88, runsToday: 54, queueDepth: 0 },
    { key: 'synthesis', name: 'Synthesis', successRate: 94.1, avgRuntimeSeconds: 311, runsToday: 47, queueDepth: 3 },
  ],
  throughput: Array.from({ length: 24 }, (_, i) => {
    const base = [2, 1, 1, 0, 1, 2, 4, 6, 9, 12, 14, 13, 11, 15, 17, 16, 13, 10, 8, 7, 6, 5, 4, 3];
    return { hour: `${String(i).padStart(2, '0')}:00`, runs: base[i] };
  }),
  cpuPct: 46,
  memoryPct: 63,
  vectorIndexSize: 1_284_902,
};

export const CREDITS: CreditBalance = {
  used: 6_420,
  total: 20_000,
  resetsAt: daysAhead(12),
  plan: 'Research Pro',
};

export const NOTIFICATIONS: AppNotification[] = [
  {
    id: 'ntf_1',
    title: 'Synopsis ready',
    body: '“Retrieval-Augmented Generation for Scientific Literature” finished with 32 papers analysed.',
    level: 'success',
    read: false,
    createdAt: minutesAgo(46),
    sessionId: 'rs_001',
  },
  {
    id: 'ntf_2',
    title: 'Internet Research Agent failed',
    body: 'Search provider rate limit exceeded on “Differential Privacy Guarantees in Federated Learning”.',
    level: 'error',
    read: false,
    createdAt: hoursAgo(29),
    sessionId: 'rs_003',
  },
  {
    id: 'ntf_3',
    title: 'Vector store degraded',
    body: 'Qdrant p95 latency is 412 ms — above the 250 ms threshold. Retrieval may be slower than usual.',
    level: 'warn',
    read: false,
    createdAt: hoursAgo(3),
    sessionId: null,
  },
  {
    id: 'ntf_4',
    title: 'Credits at 32%',
    body: '6,420 of 20,000 monthly research credits used. Resets in 12 days.',
    level: 'info',
    read: true,
    createdAt: daysAgo(1),
    sessionId: null,
  },
];

export const WORKSPACES: Workspace[] = [
  { id: 'ws_lab', name: 'Applied AI Lab', plan: 'Research Pro', members: 12 },
  { id: 'ws_personal', name: 'Personal Workspace', plan: 'Free', members: 1 },
  { id: 'ws_thesis', name: 'Thesis — Neural Retrieval', plan: 'Research Pro', members: 3 },
];

export const SETTINGS: UserSettings = {
  profile: {
    id: 'usr_1',
    name: OWNER,
    email: 'aria.menon@aikdap.io',
    role: 'Principal Research Scientist',
    organization: 'Applied AI Lab',
    avatarUrl: null,
    initials: 'AM',
  },
  apiKeys: [
    {
      provider: 'openai',
      label: 'OpenAI',
      maskedKey: 'sk-••••••••••••••••••••4f2a',
      state: 'connected',
      lastCheckedAt: minutesAgo(18),
      note: 'Used for GPT-4 Turbo synthesis and text-embedding-3-small.',
    },
    {
      provider: 'gemini',
      label: 'Google Gemini',
      maskedKey: 'AIza••••••••••••••••9dK1',
      state: 'connected',
      lastCheckedAt: minutesAgo(18),
      note: 'Long-context ingestion for deep-dive runs.',
    },
    {
      provider: 'anthropic',
      label: 'Anthropic Claude',
      maskedKey: 'sk-ant-••••••••••••7bQ0',
      state: 'connected',
      lastCheckedAt: hoursAgo(2),
      note: 'Default synthesis model for deep dives.',
    },
    {
      provider: 'serpapi',
      label: 'SerpAPI (Web Search)',
      maskedKey: null,
      state: 'error',
      lastCheckedAt: hoursAgo(29),
      note: 'Quota exhausted — the Internet Research Agent is failing runs.',
    },
    {
      provider: 'semantic_scholar',
      label: 'Semantic Scholar',
      maskedKey: null,
      state: 'not_configured',
      lastCheckedAt: null,
      note: 'Optional. Raises the rate limit from 100 to 5,000 requests per 5 minutes.',
    },
  ],
  vectorStore: {
    kind: 'qdrant',
    state: 'connected',
    collection: 'aikdap_papers',
    vectors: 1_284_902,
    dimensions: 1024,
    endpoint: 'http://localhost:6333',
  },
  exportPreferences: {
    defaultFormat: 'pdf',
    citationStyle: 'ieee',
    includeAbstracts: true,
    includeCharts: true,
    includeRawCitations: false,
  },
  defaultModel: {
    provider: 'anthropic',
    model: 'claude-opus-4',
    temperature: 0.3,
    maxTokens: 8192,
  },
  notifications: {
    emailOnCompletion: true,
    weeklyDigest: false,
    agentFailures: true,
  },
};

/* -------------------------------------------------------------------------- */
/* RAG chat                                                                   */
/* -------------------------------------------------------------------------- */

export const CHAT_SEED: ChatMessage[] = [
  {
    id: 'msg_1',
    role: 'assistant',
    content:
      "I've indexed all 32 papers from this run. Ask me anything about the retrieved literature — I answer only from the indexed sources and cite the passages I used.",
    createdAt: minutesAgo(44),
  },
];

/** Canned RAG answers — matched by keyword so the demo feels responsive. */
export const CHAT_RESPONSES: { match: RegExp; content: string; sources: string[] }[] = [
  {
    match: /chunk|chunking|split/i,
    content:
      'Every structure-aware paper in this corpus reports flat fixed-size chunking as their largest ablation loss — between 8 and 20 points on multi-hop sets. RAPTOR attributes the gap to losing document hierarchy, and GraphRAG to losing cross-document entity links. The practical recommendation from the synthesis: chunk at section boundaries with page and section provenance retained, then add hierarchical summaries only after a flat baseline is measured.',
    sources: ['paper_raptor', 'paper_graphrag', 'paper_rag_lewis'],
  },
  {
    match: /evaluat|metric|faithful/i,
    content:
      'RAGAS is the reference-free framework used across the newer papers, scoring faithfulness, answer relevance and context relevance separately. The key finding for your pipeline is that faithfulness and context relevance fail *independently* — a retrieval regression can leave faithfulness untouched while collapsing answer usefulness, so both must be gated in CI.',
    sources: ['paper_ragas', 'paper_self_rag'],
  },
  {
    match: /retriev|dense|bm25|hybrid/i,
    content:
      'The evidence favours hybrid retrieval. BEIR shows no single retriever wins across domains and that BM25 remains a strong zero-shot baseline; DPR shows dense retrieval beating BM25 by 9–19% top-20 accuracy when in-domain supervision exists. Scientific vocabulary is exact-match heavy, which is precisely where sparse retrieval holds up — so fuse both with RRF and re-rank the top 50 with a cross-encoder.',
    sources: ['paper_beir', 'paper_dpr', 'paper_colbert'],
  },
  {
    match: /gap|unsolved|open problem|future/i,
    content:
      'Four gaps came out of the synthesis: (1) cross-document reasoning over conflicting findings is not benchmarked publicly; (2) citation verification is addressed by only two papers in the corpus; (3) no accepted protocol exists for index freshness on preprint corpora; (4) tables and figures are dropped by every reviewed retrieval method. Gaps 1 and 2 are the ones directly on your critical path.',
    sources: ['paper_self_rag', 'paper_graphrag', 'paper_ragas'],
  },
  {
    match: /cost|token|budget|latency/i,
    content:
      'Two cost levers dominate. Self-RAG shows adaptive retrieval beats always-retrieve on both accuracy and cost by skipping retrieval on easy queries. GraphRAG is the opposite trade — index construction is LLM-expensive but amortises across every global query afterwards. For a 60-paper deep dive, the synthesis step is ~40% of total tokens, so per-agent budgets should be weighted there.',
    sources: ['paper_self_rag', 'paper_graphrag'],
  },
];

export const CHAT_FALLBACK =
  "Based on the indexed papers: the corpus converges on retrieval quality — not generator size — as the dominant factor in end-to-end factuality. Every head-to-head comparison in these 32 papers puts a stronger retriever with a weaker generator ahead of the reverse. If you want a more specific answer, ask about chunking, retrieval strategy, evaluation, research gaps or cost.";
