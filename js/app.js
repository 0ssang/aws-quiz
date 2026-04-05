const { useState, useEffect, useCallback } = React;

/* ── localStorage 유틸 ── */
const STORAGE_KEY = 'aif_quiz_stats';
const loadStats = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
};
const saveStats = (s) => localStorage.setItem(STORAGE_KEY, JSON.stringify(s));

/* ── cite 태그 제거 ── */
const removeCite = (text) => text.replace(/\s*\[cite:\s*[\d,\s]+\]/g, '');

/* ── 보기 레이블 파싱 ── */
const parseLabel = (text) => {
  const cleaned = removeCite(text);
  const m = cleaned.match(/^([A-E])\.\s*/);
  return m ? { label: m[1], body: cleaned.slice(m[0].length) } : { label: '', body: cleaned };
};

/* ── ProgressBar ── */
function ProgressBar({ current, total }) {
  const pct = ((current + 1) / total) * 100;
  return (
    <div className="w-full bg-slate-700 rounded-full h-3 mb-6 overflow-hidden">
      <div className="progress-bar bg-gradient-to-r from-cyan-500 to-blue-500 h-3 rounded-full" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ── QuizCard ── */
function QuizCard({ q, index, total, questions, onNext, onAnswer, onJump, answered, selectedLabels, results }) {
  const [hintOpen, setHintOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const isAcceptAny = Array.isArray(q.answer) && q.acceptAny;
  const isMulti = Array.isArray(q.answer) && !q.acceptAny;
  const correctSet = new Set(Array.isArray(q.answer) ? q.answer : [q.answer]);
  const needed = isMulti ? q.answer.length : 1;

  const [picks, setPicks] = useState([]);
  const locked = answered;

  const handlePick = (label) => {
    if (locked) return;
    if (isMulti) {
      let next;
      if (picks.includes(label)) { next = picks.filter(l => l !== label); }
      else if (picks.length < needed) { next = [...picks, label]; }
      else return;
      setPicks(next);
      if (next.length === needed) {
        const isCorrect = next.length === correctSet.size && next.every(l => correctSet.has(l));
        onAnswer(isCorrect, next);
      }
    } else {
      setPicks([label]);
      onAnswer(correctSet.has(label), [label]);
    }
  };

  useEffect(() => { setHintOpen(false); setPicks([]); }, [q.id]);

  const getOptionStyle = (label) => {
    const base = 'w-full text-left p-4 rounded-xl border-2 transition-all duration-200 text-sm md:text-base ';
    const picked = (locked ? selectedLabels : picks).includes(label);
    if (!locked && !picked) return base + 'border-slate-600 bg-slate-800/60 hover:border-cyan-400 hover:bg-slate-700/80 text-slate-200 cursor-pointer active:scale-[0.98]';
    if (!locked && picked) return base + 'border-cyan-400 bg-cyan-900/30 text-white cursor-pointer';
    if (locked && isAcceptAny) {
      if (picked && correctSet.has(label)) return base + 'border-emerald-400 bg-emerald-900/40 text-emerald-200';
      if (picked && !correctSet.has(label)) return base + 'border-red-400 bg-red-900/40 text-red-200';
      return base + 'border-slate-700 bg-slate-800/40 text-slate-400 cursor-default';
    }
    if (locked && correctSet.has(label)) return base + 'border-emerald-400 bg-emerald-900/40 text-emerald-200';
    if (locked && picked && !correctSet.has(label)) return base + 'border-red-400 bg-red-900/40 text-red-200';
    return base + 'border-slate-700 bg-slate-800/40 text-slate-400 cursor-default';
  };

  const getNavBtnStyle = (i) => {
    const r = results.find(res => res.id === questions[i].id);
    if (i === index) return 'bg-cyan-500 text-white border-cyan-400';
    if (r && r.correct) return 'bg-emerald-500/30 text-emerald-300 border-emerald-500/50';
    if (r && !r.correct) return 'bg-red-500/30 text-red-300 border-red-500/50';
    return 'bg-slate-900/60 text-slate-400 border-slate-700 hover:border-cyan-400 hover:text-white';
  };

  return (
    <div className="fade-in max-w-2xl mx-auto">
      <ProgressBar current={index} total={total} />
      {/* 문제 번호 네비게이션 */}
      <div className="mb-4">
        <button onClick={() => setNavOpen(!navOpen)} className="w-full text-left bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-300 transition-colors flex items-center justify-between">
          <span>📋 Q{q.id} · {index + 1}/{total}</span>
          <span className="text-xs text-slate-500">{navOpen ? '닫기 ▲' : '문제 이동 ▼'}</span>
        </button>
        <div className={`slide-down ${navOpen ? 'open' : ''}`}>
          <div className="grid grid-cols-8 md:grid-cols-10 gap-1.5 mt-2">
            {questions.map((qq, i) => (
              <button key={qq.id} onClick={() => { onJump(i); setNavOpen(false); }}
                className={`border rounded-lg py-1.5 text-xs font-medium transition-all active:scale-[0.95] ${getNavBtnStyle(i)}`}>
                {qq.id}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="bg-slate-800/80 backdrop-blur rounded-2xl shadow-2xl border border-slate-700 p-6 md:p-8">
        {/* 문제 번호 + 태그 */}
        <div className="flex items-center gap-3 mb-4">
          <span className="bg-cyan-500/20 text-cyan-300 text-xs font-bold px-3 py-1 rounded-full">Q{q.id}</span>
          <span className="text-slate-400 text-xs">{index + 1} / {total}</span>
          {isMulti && <span className="bg-amber-500/20 text-amber-300 text-xs font-bold px-3 py-1 rounded-full">복수 선택 ({needed}개)</span>}
          {isAcceptAny && <span className="bg-orange-500/20 text-orange-300 text-xs font-bold px-3 py-1 rounded-full">⚠️ 정답 논란</span>}
        </div>
        {/* 질문 */}
        <h2 className="text-lg md:text-xl font-semibold text-white leading-relaxed mb-6">{removeCite(q.question)}</h2>
        {/* 보기 */}
        <div className="flex flex-col gap-3 mb-6">
          {q.options.map((opt) => {
            const { label, body } = parseLabel(opt);
            return (
              <button key={label} onClick={() => handlePick(label)} disabled={locked} className={getOptionStyle(label)}>
                <span className="font-bold mr-2 text-cyan-400">{label}.</span>{body}
              </button>
            );
          })}
        </div>

        {/* 결과 피드백 */}
        {locked && (() => {
          const isCorrectResult = isAcceptAny
            ? selectedLabels.some(l => correctSet.has(l))
            : selectedLabels.every(l => correctSet.has(l)) && selectedLabels.length === correctSet.size;
          return (
            <div className={`rounded-xl p-4 mb-4 text-center font-bold text-lg ${isCorrectResult ? 'bg-emerald-900/40 text-emerald-300' : 'bg-red-900/40 text-red-300'}`}>
              {isCorrectResult ? '🎉 정답입니다!' : `❌ 오답! 정답: ${[...correctSet].join(', ')}`}
            </div>
          );
        })()}
        {/* 힌트 토글 */}
        <button onClick={() => setHintOpen(!hintOpen)} className="w-full text-left bg-slate-700/60 hover:bg-slate-700 rounded-xl px-5 py-3 text-sm text-amber-300 font-medium transition-colors">
          💡 강사의 힌트 및 해설 보기 {hintOpen ? '▲' : '▼'}
        </button>
        <div className={`slide-down ${hintOpen ? 'open' : ''} bg-slate-900/60 rounded-xl px-5 text-slate-300 text-sm leading-relaxed`}>
          {removeCite(q.explanation)}
        </div>
        {/* 다음 버튼 */}
        {locked && (
          <button onClick={onNext} className="mt-6 w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold py-4 rounded-xl text-lg transition-all active:scale-[0.97] shadow-lg shadow-cyan-500/20">
            {index < total - 1 ? '다음 문제 →' : '결과 보기 🏆'}
          </button>
        )}
      </div>
    </div>
  );
}

/* ── ResultView ── */
function ResultView({ results, questions, onRetry, onReview, onReset }) {
  const answeredIds = new Set(results.map(r => r.id));
  const correct = results.filter(r => r.correct).length;
  const wrong = results.filter(r => !r.correct);
  const skipped = questions.filter(q => !answeredIds.has(q.id));
  const totalAnswered = results.length;
  const pct = totalAnswered > 0 ? Math.round((correct / totalAnswered) * 100) : 0;

  return (
    <div className="fade-in max-w-2xl mx-auto">
      <div className="bg-slate-800/80 backdrop-blur rounded-2xl shadow-2xl border border-slate-700 p-6 md:p-8 text-center">
        <div className="text-6xl mb-4">{pct >= 80 ? '🏆' : pct >= 60 ? '👍' : '💪'}</div>
        <h2 className="text-3xl font-bold text-white mb-2">퀴즈 완료!</h2>
        <p className="text-slate-400 mb-6">풀이 {totalAnswered}문제 중 {correct}문제 정답{skipped.length > 0 ? ` · 미풀이 ${skipped.length}문제` : ''}</p>
        {/* 원형 점수 */}
        <div className="relative w-40 h-40 mx-auto mb-6">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="#334155" strokeWidth="10" />
            <circle cx="60" cy="60" r="52" fill="none" stroke={pct >= 80 ? '#22d3ee' : pct >= 60 ? '#facc15' : '#f87171'} strokeWidth="10" strokeDasharray={`${pct * 3.267} 326.7`} strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-white">{pct}%</span>
        </div>
        {/* 오답 목록 */}
        {wrong.length > 0 && (
          <div className="text-left bg-slate-900/60 rounded-xl p-4 mb-4 max-h-48 overflow-y-auto">
            <h3 className="text-red-300 font-bold mb-3">❌ 오답 ({wrong.length}개)</h3>
            {wrong.map(r => {
              const q = questions.find(qq => qq.id === r.id);
              return (
                <div key={r.id} className="mb-2 text-sm text-slate-300 border-b border-slate-700 pb-2">
                  <span className="text-cyan-400 font-bold mr-2">Q{r.id}.</span>
                  {removeCite(q.question).slice(0, 70)}...
                  <span className="ml-2 text-emerald-400">정답: {Array.isArray(q.answer) ? q.answer.join(', ') : q.answer}</span>
                </div>
              );
            })}
          </div>
        )}
        {/* 미풀이 목록 */}
        {skipped.length > 0 && (
          <div className="text-left bg-slate-900/60 rounded-xl p-4 mb-6 max-h-48 overflow-y-auto">
            <h3 className="text-slate-400 font-bold mb-3">⏭️ 미풀이 ({skipped.length}개)</h3>
            {skipped.map(q => (
              <div key={q.id} className="mb-2 text-sm text-slate-400 border-b border-slate-700 pb-2">
                <span className="text-cyan-400 font-bold mr-2">Q{q.id}.</span>
                {removeCite(q.question).slice(0, 70)}...
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-3">
          {wrong.length > 0 && (
            <button onClick={onReview} className="w-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold py-3 rounded-xl transition-colors">
              📝 틀린 문제 복습하기 ({wrong.length}개)
            </button>
          )}
          <button onClick={onRetry} className="w-full bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold py-3 rounded-xl transition-colors">
            🔁 전체 다시 풀기
          </button>
          <button onClick={onReset} className="w-full bg-slate-700/60 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-xl transition-colors">
            🏠 처음으로
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── HomeView ── */
/* ── HomeView (자격증 선택) ── */
function HomeView({ onSelectExam, onClearStats, stats }) {
  const examKeys = Object.keys(quizCatalog);
  return (
    <div className="fade-in max-w-2xl mx-auto">
      <div className="bg-slate-800/80 backdrop-blur rounded-2xl shadow-2xl border border-slate-700 p-6 md:p-8 text-center">
        <div className="text-6xl mb-4">☁️</div>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">AWS 자격증 모의고사</h1>
        <p className="text-slate-400 mb-8">시험 종류를 선택하세요</p>
        <div className="flex flex-col gap-3 mb-6">
          {examKeys.map(key => {
            const exam = quizCatalog[key];
            const examStats = (stats[key]) || {};
            return (
              <button key={key} onClick={() => onSelectExam(key)}
                className="w-full text-left bg-slate-900/60 hover:bg-slate-700/80 border border-slate-700 hover:border-cyan-400 rounded-xl p-5 transition-all active:scale-[0.98]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{exam.icon}</span>
                    <div>
                      <div className="text-white font-bold text-lg">{key}</div>
                      <div className="text-slate-400 text-sm">{exam.name} · {exam.data.length}문제</div>
                    </div>
                  </div>
                  {examStats.attempts > 0 && (
                    <div className="text-right">
                      <div className="text-cyan-300 font-bold">{examStats.bestPct}%</div>
                      <div className="text-slate-500 text-xs">최고 점수</div>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
        {Object.values(stats).some(s => s && s.attempts > 0) && (
          <button onClick={onClearStats} className="text-xs text-slate-500 hover:text-slate-300 mt-2 transition-colors">
            전체 통계 초기화
          </button>
        )}
      </div>
    </div>
  );
}

/* ── ExamHomeView (선택한 자격증의 시작 화면) ── */
function ExamHomeView({ examKey, onStart, onStartFrom, onBack, stats }) {
  const exam = quizCatalog[examKey];
  const examStats = (stats[examKey]) || {};
  const attempts = examStats.attempts || 0;
  const bestPct = examStats.bestPct || 0;
  const lastPct = examStats.lastPct || 0;
  const [showGrid, setShowGrid] = useState(false);

  return (
    <div className="fade-in max-w-2xl mx-auto">
      <div className="bg-slate-800/80 backdrop-blur rounded-2xl shadow-2xl border border-slate-700 p-6 md:p-8 text-center">
        <button onClick={onBack} className="text-slate-400 hover:text-white text-sm mb-4 inline-flex items-center gap-1 transition-colors">← 시험 선택으로</button>
        <div className="text-6xl mb-4">{exam.icon}</div>
        <h1 className="text-3xl font-bold text-white mb-2">{examKey} 모의고사</h1>
        <p className="text-slate-400 mb-8">{exam.name} ({exam.data.length}문제)</p>
        {attempts > 0 && (
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-slate-900/60 rounded-xl p-4">
              <div className="text-2xl font-bold text-cyan-300">{attempts}</div>
              <div className="text-xs text-slate-400 mt-1">총 시도</div>
            </div>
            <div className="bg-slate-900/60 rounded-xl p-4">
              <div className="text-2xl font-bold text-emerald-300">{bestPct}%</div>
              <div className="text-xs text-slate-400 mt-1">최고 점수</div>
            </div>
            <div className="bg-slate-900/60 rounded-xl p-4">
              <div className="text-2xl font-bold text-amber-300">{lastPct}%</div>
              <div className="text-xs text-slate-400 mt-1">최근 점수</div>
            </div>
          </div>
        )}
        <button onClick={() => onStart(exam.data)} className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold py-4 rounded-xl text-lg transition-all active:scale-[0.97] shadow-lg shadow-cyan-500/20 mb-3">
          🚀 전체 문제 풀기 ({exam.data.length}문제)
        </button>
        <button onClick={() => { const shuffled = [...exam.data].sort(() => Math.random() - 0.5).slice(0, Math.min(20, exam.data.length)); onStart(shuffled); }} className="w-full bg-slate-700/60 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-xl transition-colors mb-3">
          🎲 랜덤 {Math.min(20, exam.data.length)}문제 풀기
        </button>
        {/* 문제 번호 선택 */}
        <button onClick={() => setShowGrid(!showGrid)} className="w-full bg-slate-700/60 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-xl transition-colors mb-3">
          📋 문제 번호 선택 {showGrid ? '▲' : '▼'}
        </button>
        <div className={`slide-down ${showGrid ? 'open' : ''}`}>
          <div className="grid grid-cols-8 md:grid-cols-10 gap-2 mt-2">
            {exam.data.map((q, i) => (
              <button key={q.id} onClick={() => onStartFrom(exam.data, i)}
                className="bg-slate-900/60 hover:bg-cyan-500/30 hover:border-cyan-400 border border-slate-700 rounded-lg py-2 text-sm text-slate-300 hover:text-white transition-all active:scale-[0.95]">
                {q.id}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── App ── */
function App() {
  const [view, setView] = useState('home'); // home | examHome | quiz | result
  const [selectedExam, setSelectedExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [results, setResults] = useState([]);
  const [answered, setAnswered] = useState(false);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [stats, setStats] = useState(loadStats());

  const selectExam = (key) => { setSelectedExam(key); setView('examHome'); };

  const startQuiz = (qs) => {
    setQuestions(qs);
    setCurrentIdx(0);
    setResults([]);
    setAnswered(false);
    setSelectedLabels([]);
    setView('quiz');
  };

  const startQuizFrom = (qs, fromIdx) => {
    setQuestions(qs.slice(fromIdx));
    setCurrentIdx(0);
    setResults([]);
    setAnswered(false);
    setSelectedLabels([]);
    setView('quiz');
  };

  const handleAnswer = (isCorrect, labels) => {
    setAnswered(true);
    setSelectedLabels(labels);
    setResults(prev => [...prev, { id: questions[currentIdx].id, correct: isCorrect, selected: labels }]);
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
      setAnswered(false);
      setSelectedLabels([]);
    } else {
      const finalResults = [...results];
      const correct = finalResults.filter(r => r.correct).length;
      const pct = Math.round((correct / finalResults.length) * 100);
      const prev = loadStats();
      const examPrev = prev[selectedExam] || {};
      const updated = {
        ...prev,
        [selectedExam]: {
          attempts: (examPrev.attempts || 0) + 1,
          bestPct: Math.max(examPrev.bestPct || 0, pct),
          lastPct: pct,
          lastWrong: finalResults.filter(r => !r.correct).map(r => r.id),
        }
      };
      saveStats(updated);
      setStats(updated);
      setView('result');
    }
  };

  const handleReview = () => {
    const wrongIds = results.filter(r => !r.correct).map(r => r.id);
    const reviewQs = questions.filter(q => wrongIds.includes(q.id));
    startQuiz(reviewQs);
  };

  const clearStats = () => { localStorage.removeItem(STORAGE_KEY); setStats({}); };
  const goHome = () => { setSelectedExam(null); setView('home'); };

  const handleJump = (targetIdx) => {
    const existing = results.find(r => r.id === questions[targetIdx].id);
    setCurrentIdx(targetIdx);
    setAnswered(!!existing);
    setSelectedLabels(existing ? existing.selected : []);
  };

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      {view === 'home' && <HomeView onSelectExam={selectExam} onClearStats={clearStats} stats={stats} />}
      {view === 'examHome' && <ExamHomeView examKey={selectedExam} onStart={startQuiz} onStartFrom={startQuizFrom} onBack={goHome} stats={stats} />}
      {view === 'quiz' && questions[currentIdx] && (
        <QuizCard
          q={questions[currentIdx]}
          index={currentIdx}
          total={questions.length}
          questions={questions}
          onNext={handleNext}
          onAnswer={handleAnswer}
          onJump={handleJump}
          answered={answered}
          selectedLabels={selectedLabels}
          results={results}
        />
      )}
      {view === 'result' && <ResultView results={results} questions={questions} onRetry={() => startQuiz(questions)} onReview={handleReview} onReset={goHome} />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
