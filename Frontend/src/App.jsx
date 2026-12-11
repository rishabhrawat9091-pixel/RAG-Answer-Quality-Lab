import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  FileText,
  History,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { askQuestion, checkHealth, runEvaluation } from './api';

const SAMPLE_QUESTIONS = [
  'How does TF-IDF work?',
  'What is RAG and why use it?',
  'How does reranking improve retrieval?',
  'What is faithfulness in RAG?',
  'What is the recipe for chocolate cake?',
];

function formatPct(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${(value * 100).toFixed(1)}%`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('ask');
  const [health, setHealth] = useState({ state: 'loading', documents: null, error: null });

  // Ask tab state
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(false);

  // Evaluate tab state
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState(null);
  const [evalData, setEvalData] = useState(null);

  async function refreshHealth() {
    setHealth((prev) => ({ ...prev, state: 'loading', error: null }));
    try {
      const data = await checkHealth();
      setHealth({ state: 'ok', documents: data.documents, error: null });
    } catch (err) {
      setHealth({ state: 'err', documents: null, error: err.message });
    }
  }

  useEffect(() => {
    refreshHealth();
  }, []);

  async function submitQuestion(qText) {
    const trimmed = qText.trim();
    if (!trimmed) return;

    setQuestion(trimmed);
    setAsking(true);
    setAskError(null);
    setCopied(false);

    try {
      const data = await askQuestion(trimmed);
      setResult(data);
      setHistory((prev) => {
        const filtered = prev.filter((item) => item.question !== data.question);
        return [data, ...filtered].slice(0, 12);
      });
    } catch (err) {
      setAskError(err.message);
    } finally {
      setAsking(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  async function handleRunEvaluation() {
    setEvaluating(true);
    setEvalError(null);
    try {
      const data = await runEvaluation();
      setEvalData(data);
    } catch (err) {
      setEvalError(err.message);
    } finally {
      setEvaluating(false);
    }
  }

  async function handleCopyAnswer() {
    if (!result?.answer) return;
    try {
      await navigator.clipboard.writeText(result.answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  }

  const maxScore = result?.retrieved?.length
    ? Math.max(...result.retrieved.map((d) => d.score), 0.0001)
    : 1;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <Sparkles size={20} />
            </div>
            <div>
              <h1>RAG Answer Quality Lab</h1>
              <p>TF-IDF Retrieval, Abstention &amp; Faithfulness Workbench</p>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="health-pill"
              onClick={refreshHealth}
              title="Click to re-check backend status"
            >
              <span className={`health-dot ${health.state}`} />
              {health.state === 'loading' && 'Checking backend…'}
              {health.state === 'ok' && `Backend Online · ${health.documents} docs`}
              {health.state === 'err' && 'Backend Offline (Retry)'}
            </button>

            <nav className="tabs" aria-label="Workspace views">
              <button
                type="button"
                className={`tab-btn ${activeTab === 'ask' ? 'active' : ''}`}
                onClick={() => setActiveTab('ask')}
              >
                <Search size={15} />
                Ask &amp; Inspect
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'evaluate' ? 'active' : ''}`}
                onClick={() => setActiveTab('evaluate')}
              >
                <BarChart3 size={15} />
                Evaluation Suite
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'ask' ? (
          <div className="ask-layout">
            <div>
              <section className="card">
                <form className="ask-form" onSubmit={handleFormSubmit}>
                  <div className="ask-input-wrap">
                    <Search size={17} className="ask-input-icon" />
                    <input
                      type="text"
                      className="ask-input"
                      placeholder="Ask a question about ML, RAG, embeddings, TF-IDF, attention..."
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      disabled={asking}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={asking || !question.trim()}
                  >
                    {asking ? (
                      <>
                        <Loader2 size={16} className="spin" />
                        Querying…
                      </>
                    ) : (
                      'Ask'
                    )}
                  </button>
                </form>

                <div className="samples-row">
                  <span className="samples-label">Try:</span>
                  {SAMPLE_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="sample-chip"
                      onClick={() => submitQuestion(q)}
                      disabled={asking}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {askError && (
                  <div className="error-banner" role="alert">
                    <AlertCircle size={18} />
                    <span>
                      {askError}. Make sure the FastAPI backend is running on port 8000.
                    </span>
                  </div>
                )}
              </section>

              {result ? (
                <div className="result-stack">
                  <section className="card">
                    <div className="card-header">
                      <h2 className="card-title">
                        {result.abstained ? (
                          <ShieldAlert size={18} color="#fbbf24" />
                        ) : (
                          <ShieldCheck size={18} color="#34d399" />
                        )}
                        Generated Answer
                      </h2>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className={`badge ${
                            result.abstained ? 'badge-amber' : 'badge-emerald'
                          }`}
                        >
                          {result.abstained ? 'Abstained' : 'Grounded Answer'}
                        </span>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={handleCopyAnswer}
                        >
                          {copied ? <Check size={14} /> : <Copy size={14} />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <p className={`answer-text ${result.abstained ? 'abstained' : ''}`}>
                      {result.answer}
                    </p>
                  </section>

                  <section className="metrics-grid">
                    <div className="metric-box">
                      <div className="metric-label">Faithfulness</div>
                      <div className="metric-value">
                        {result.faithfulness === null
                          ? 'N/A'
                          : formatPct(result.faithfulness)}
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width:
                              result.faithfulness === null
                                ? '0%'
                                : `${Math.round(result.faithfulness * 100)}%`,
                            background:
                              result.faithfulness === null
                                ? 'var(--text-dim)'
                                : result.faithfulness >= 0.8
                                ? 'var(--emerald)'
                                : 'var(--amber)',
                          }}
                        />
                      </div>
                    </div>

                    <div className="metric-box">
                      <div className="metric-label">Top Retrieval Score</div>
                      <div className="metric-value mono">
                        {result.retrieved?.[0]
                          ? result.retrieved[0].score.toFixed(4)
                          : '0.0000'}
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((result.retrieved?.[0]?.score || 0) * 100)
                            )}%`,
                            background: 'var(--cyan)',
                          }}
                        />
                      </div>
                    </div>

                    <div className="metric-box">
                      <div className="metric-label">Abstention Check</div>
                      <div className="metric-value" style={{ fontSize: '1.1rem' }}>
                        {result.abstained ? 'Abstained (IDK)' : 'Answered'}
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          fontSize: '0.76rem',
                          color: 'var(--text-dim)',
                        }}
                      >
                        {result.abstained
                          ? 'No document exceeded threshold'
                          : `Top source: ${result.retrieved?.[0]?.doc_id || '—'}`}
                      </div>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-header">
                      <h2 className="card-title">
                        <BookOpen size={17} color="#a5b4fc" />
                        Retrieved Contexts (Top {result.retrieved?.length || 0})
                      </h2>
                      <span className="badge badge-indigo">TF-IDF Cosine</span>
                    </div>

                    <div className="doc-list">
                      {result.retrieved?.map((doc, idx) => {
                        const relWidth =
                          maxScore > 0 ? Math.max(4, (doc.score / maxScore) * 100) : 0;
                        return (
                          <div className="doc-item" key={`${doc.doc_id}-${idx}`}>
                            <div className="doc-rank">#{idx + 1}</div>
                            <div className="doc-info">
                              <div className="doc-name">
                                <FileText size={14} color="#94a3b8" />
                                <span className="mono">{doc.doc_id}</span>
                              </div>
                              <div className="doc-bar-track">
                                <div
                                  className="doc-bar-fill"
                                  style={{ width: `${doc.score > 0 ? relWidth : 0}%` }}
                                />
                              </div>
                            </div>
                            <div className="doc-score mono">{doc.score.toFixed(4)}</div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              ) : (
                <section className="card empty-state" style={{ marginTop: 20 }}>
                  <div className="empty-icon">
                    <Search size={22} />
                  </div>
                  <h3 style={{ margin: '0 0 6px', color: 'var(--text)' }}>
                    Ask a question to inspect retrieval &amp; faithfulness
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    Enter a query above or pick a sample prompt to see the generated
                    answer, top-3 retrieved markdown docs, and faithfulness score.
                  </p>
                </section>
              )}
            </div>

            <aside className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <History size={16} color="#94a3b8" />
                  Recent Queries
                </h2>
                {history.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setHistory([])}
                    title="Clear history"
                  >
                    <Trash2 size={13} />
                    Clear
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-dim)' }}>
                  Your session queries will appear here for quick comparison.
                </p>
              ) : (
                <div className="history-list">
                  {history.map((item) => (
                    <button
                      key={item.question}
                      type="button"
                      className={`history-item ${
                        result?.question === item.question ? 'active' : ''
                      }`}
                      onClick={() => {
                        setQuestion(item.question);
                        setResult(item);
                        setAskError(null);
                      }}
                    >
                      <div className="history-q">{item.question}</div>
                      <div className="history-meta">
                        <span>{item.abstained ? 'Abstained' : item.retrieved?.[0]?.doc_id}</span>
                        <span className="mono">
                          {item.retrieved?.[0]?.score.toFixed(3)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </aside>
          </div>
        ) : (
          <div>
            <div className="eval-header">
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: '1.2rem' }}>
                  Evaluation Benchmark
                </h2>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Runs <code className="mono">GET /evaluate</code> against{' '}
                  <code className="mono">data/eval_questions.json</code> at threshold{' '}
                  <code className="mono">0.0</code>.
                </p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={handleRunEvaluation}
                disabled={evaluating}
              >
                {evaluating ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Running Evaluation…
                  </>
                ) : (
                  <>
                    <Activity size={16} />
                    {evalData ? 'Re-run Evaluation' : 'Run Evaluation'}
                  </>
                )}
              </button>
            </div>

            {evalError && (
              <div className="error-banner" role="alert" style={{ marginBottom: 20 }}>
                <AlertCircle size={18} />
                <span>{evalError}</span>
              </div>
            )}

            {evalData ? (
              <>
                <div className="eval-kpis">
                  <div className="kpi-card">
                    <div className="kpi-label">Top-1 Retrieval Rate (Hit@1)</div>
                    <div className="kpi-val" style={{ color: '#818cf8' }}>
                      {formatPct(evalData.hit_at_1)}
                    </div>
                    <div className="kpi-desc">
                      Expected source doc ranked #1 among answerable queries
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Top-3 Retrieval Rate (Hit@3)</div>
                    <div className="kpi-val" style={{ color: '#22d3ee' }}>
                      {formatPct(evalData.hit_at_3)}
                    </div>
                    <div className="kpi-desc">
                      Expected source doc found anywhere in top 3 results
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Answer Accuracy</div>
                    <div className="kpi-val" style={{ color: '#34d399' }}>
                      {formatPct(evalData.answer_accuracy)}
                    </div>
                    <div className="kpi-desc">
                      Generated answer contains the expected fact
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Correct Abstentions</div>
                    <div className="kpi-val mono" style={{ color: '#fbbf24' }}>
                      {evalData.correct_abstentions}
                    </div>
                    <div className="kpi-desc">
                      Unanswerable queries where the system said &ldquo;I don&apos;t know&rdquo;
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <section className="card empty-state">
                <div className="empty-icon">
                  <BarChart3 size={22} />
                </div>
                <h3 style={{ margin: '0 0 6px', color: 'var(--text)' }}>
                  No evaluation run yet
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem' }}>
                  Click &ldquo;Run Evaluation&rdquo; to compute Hit@1, Hit@3, Answer
                  Accuracy, and Correct Abstentions.
                </p>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
