import { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const STUDIO_ACTIONS = [
  {
    mode: 'resumen',
    title: 'Hacer resumen',
    desc: 'Explicación corta y ordenada de todo el texto',
    accent: '#2563eb',
    softBg: '#eff6ff',
  },
  {
    mode: 'puntos_clave',
    title: 'Ideas principales',
    desc: 'Lista con los puntos más importantes para repasar',
    accent: '#059669',
    softBg: '#ecfdf5',
  },
  {
    mode: 'quiz',
    title: 'Preguntas de práctica',
    desc: 'Cuestionario corto con respuestas para estudiar',
    accent: '#d97706',
    softBg: '#fffbeb',
  },
];

const QUICK_QUESTIONS = [
  '¿De qué trata este tema?',
  'Explícalo con palabras fáciles',
  '¿Qué puede venir en el examen?',
];

const MODE_META = {
  resumen: { label: 'Resumen', bg: '#dbeafe', color: '#1d4ed8' },
  puntos_clave: { label: 'Ideas principales', bg: '#d1fae5', color: '#065f46' },
  quiz: { label: 'Preguntas de práctica', bg: '#fef3c7', color: '#92400e' },
  consulta: { label: 'Pregunta al texto', bg: '#ede9fe', color: '#5b21b6' },
};

function cleanPlainText(rawText = '') {
  return rawText
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\*(.*?)\*/g, '$1')
    .trim();
}

function renderFormattedLine(line, idx) {
  const trimmed = line.trim();
  if (!trimmed) {
    return <div key={idx} style={{ height: 8 }} />;
  }

  const isBullet = /^(\*|-|•|\d+\.)\s+/.test(trimmed);
  const contentWithoutBullet = isBullet
    ? trimmed.replace(/^(\*|-|•|\d+\.)\s+/, '')
    : trimmed;

  const parts = contentWithoutBullet.split(/(\*\*.*?\*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} style={{ color: '#0f172a', fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part.replace(/\*(.*?)\*/g, '$1')}</span>;
  });

  if (isBullet) {
    return (
      <div key={idx} style={{ display: 'flex', gap: 9, alignItems: 'flex-start', marginBottom: 6 }}>
        <span style={{ color: '#2563eb', fontWeight: 800, lineHeight: 1.55 }}>•</span>
        <span style={{ flex: 1, lineHeight: 1.6 }}>{parts}</span>
      </div>
    );
  }

  return (
    <p key={idx} style={{ margin: '0 0 8px', lineHeight: 1.65 }}>
      {parts}
    </p>
  );
}

async function extractTextFromFile(file) {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith('.pdf')) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pagesText = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items.map((item) => item.str);
      pagesText.push(strings.join(' '));
    }

    return pagesText.join('\n\n').trim();
  }

  return await file.text();
}

function TypingDots() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </span>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [authMode, setAuthMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [generatedResetCode, setGeneratedResetCode] = useState('');
  const [resetStep, setResetStep] = useState('request');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [notebooks, setNotebooks] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [readingFile, setReadingFile] = useState(false);
  const [savingNotebook, setSavingNotebook] = useState(false);

  const [question, setQuestion] = useState('');
  const [loadingNotebooks, setLoadingNotebooks] = useState(false);
  const [generatingMode, setGeneratingMode] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const fileInputRef = useRef(null);

  const filteredNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notebooks;
    return notebooks.filter((n) => n.title.toLowerCase().includes(q));
  }, [notebooks, searchQuery]);

  const selectedNotebook =
    notebooks.find((n) => n._id === selectedId) || filteredNotebooks[0] || null;

  const modalWordCount = useMemo(() => {
    const trimmed = sourceText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [sourceText]);

  const activeWordCount = useMemo(() => {
    if (!selectedNotebook?.sourceText) return 0;
    return selectedNotebook.sourceText.trim().split(/\s+/).length;
  }, [selectedNotebook]);

  function notify(text, type = 'info') {
    setStatusMsg({ text, type });
  }

  function switchAuthView(mode) {
    setAuthMode(mode);
    setAuthError('');
    setAuthSuccess('');
    if (mode === 'recover') {
      setResetStep('request');
      setGeneratedResetCode('');
      setResetCodeInput('');
      setNewPassword('');
    }
  }

  async function fetchNotebooks(currentToken = token) {
    if (!currentToken) return;
    setLoadingNotebooks(true);
    try {
      const res = await fetch(`${API_URL}/api/notebooks`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudieron cargar tus cuadernos');
      setNotebooks(data);
      if (data.length > 0) {
        setSelectedId((prev) => prev || data[0]._id);
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingNotebooks(false);
    }
  }

  useEffect(() => {
    if (token) {
      fetchNotebooks(token);
    }
  }, [token]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);

    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body = authMode === 'login' ? { email, password } : { name, email, password };

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo entrar a tu cuenta');

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRequestResetCode(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo crear el código');

      setGeneratedResetCode(data.resetCode);
      setResetCodeInput(data.resetCode);
      setResetStep('verify');
      setAuthSuccess(data.message);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleConfirmResetPassword(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          code: resetCodeInput,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo cambiar la contraseña');

      setAuthMode('login');
      setPassword('');
      setResetCodeInput('');
      setNewPassword('');
      setGeneratedResetCode('');
      setAuthSuccess(data.message);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setNotebooks([]);
    setSelectedId('');
    setStatusMsg({ type: '', text: '' });
  }

  async function processSelectedFile(file) {
    if (!file) return;

    const allowedExtensions = ['.txt', '.md', '.csv', '.json', '.pdf'];
    const lowerName = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some((ext) => lowerName.endsWith(ext));

    if (!isAllowed) {
      notify('Solo puedes subir archivos PDF o de texto (.txt, .md, .csv, .json).', 'error');
      return;
    }

    setReadingFile(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const extracted = await extractTextFromFile(file);
      if (!extracted || !extracted.trim()) {
        throw new Error('El archivo está vacío o es un PDF escaneado como imagen.');
      }

      setSourceText(extracted);
      setUploadedFileName(file.name);
      if (!title.trim()) {
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        setTitle(cleanTitle);
      }
      notify(`¡Listo! Se leyó el texto de "${file.name}".`, 'success');
    } catch (err) {
      notify(err.message || 'No se pudo leer ese archivo.', 'error');
    } finally {
      setReadingFile(false);
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    await processSelectedFile(file);
    e.target.value = '';
  }

  async function handleFileDrop(e) {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    await processSelectedFile(file);
  }

  async function handleCreateNotebook(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    if (!title.trim() || !sourceText.trim()) {
      notify('Ponle un nombre a tu cuaderno y agrega tus apuntes o sube un archivo.', 'error');
      return;
    }

    setSavingNotebook(true);
    try {
      const res = await fetch(`${API_URL}/api/notebooks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: title.trim(), sourceText: sourceText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo guardar el cuaderno');

      setNotebooks((prev) => [data, ...prev]);
      setSelectedId(data._id);
      setTitle('');
      setSourceText('');
      setUploadedFileName('');
      setIsModalOpen(false);
      notify('¡Cuaderno guardado! Ya puedes usar las opciones de IA a la derecha.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingNotebook(false);
    }
  }

  async function handleDeleteNotebook(notebookId, e) {
    e.stopPropagation();
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_URL}/api/notebooks/${notebookId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo borrar el cuaderno');

      const remaining = notebooks.filter((n) => n._id !== notebookId);
      setNotebooks(remaining);
      if (selectedId === notebookId) {
        setSelectedId(remaining[0]?._id || '');
      }
      notify('Cuaderno eliminado.', 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function triggerAiGeneration(mode, customQuestion = '') {
    if (!selectedNotebook || generatingMode) return;
    if (mode === 'consulta' && !customQuestion.trim()) {
      notify('Escribe una pregunta sobre tus apuntes.', 'error');
      return;
    }

    setGeneratingMode(mode);
    setStatusMsg({ type: '', text: '' });

    try {
      const res = await fetch(`${API_URL}/api/notebooks/${selectedNotebook._id}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode, question: customQuestion.trim() }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.message || 'La IA no pudo responder en este momento');

      setNotebooks((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
      if (mode === 'consulta') setQuestion('');
      notify('¡Listo! Tu nota ya quedó guardada a la derecha.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGeneratingMode('');
    }
  }

  function handleAskSubmit(e) {
    e.preventDefault();
    triggerAiGeneration('consulta', question);
  }

  async function handleCopyNote(noteId, text) {
    try {
      await navigator.clipboard.writeText(cleanPlainText(text));
      setCopiedId(noteId);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      notify('No se pudo copiar el texto.', 'error');
    }
  }

  function handleDownloadNote(note, notebookTitle) {
    const label = MODE_META[note.mode]?.label || note.mode;
    const header = `${notebookTitle} — ${label}\n${'='.repeat(40)}\n\n`;
    const body = cleanPlainText(note.aiOutput);
    const blob = new Blob([header + body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${notebookTitle.toLowerCase().replace(/\s+/g, '-')}-${note.mode}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!token) {
    return (
      <div className="auth-split" style={styles.authSplit}>
        <section className="auth-brand-panel" style={styles.brandPanel}>
          <div className="anim-fade-up" style={styles.brandInner}>
            <div style={styles.brandLogoRow}>
              <div style={styles.logoMark}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <span style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.02em' }}>
                Cuadernos IA
              </span>
            </div>

            <div style={{ marginTop: 44 }}>
              <span style={styles.brandPill}>Tu cuaderno de estudio inteligente</span>
              <h1 style={styles.brandTitle}>
                Entiende tus apuntes y archivos PDF en pocos minutos.
              </h1>
              <p style={styles.brandSubtitle}>
                Guarda tus lecturas de clase, sube archivos PDF o de texto y pídele a la IA que te
                haga resúmenes fáciles, listas de ideas clave o preguntas para estudiar.
              </p>
            </div>

            <div style={styles.previewMockCard}>
              <div style={styles.mockHeader}>
                <span style={styles.mockDot} />
                <span style={styles.mockDot} />
                <span style={styles.mockDot} />
                <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>
                  Así de fácil funciona
                </span>
              </div>
              <div style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.6 }}>
                1. Sube tu PDF o pega tus apuntes.
                <br />
                2. Elige <strong>Hacer resumen</strong> o <strong>Preguntas de práctica</strong>.
                <br />
                3. Guarda, copia o descarga tus notas cuando quieras.
              </div>
            </div>
          </div>
        </section>

        <section style={styles.authFormSection}>
          <div className="anim-fade-up" style={styles.authCard}>
            {authMode === 'recover' ? (
              <>
                <div style={{ marginBottom: 20 }}>
                  <button
                    type="button"
                    onClick={() => switchAuthView('login')}
                    style={styles.backLinkBtn}
                  >
                    ← Regresar
                  </button>
                  <h2 style={{ margin: '10px 0 6px', fontSize: 23, fontWeight: 800, color: '#0f172a' }}>
                    Recuperar contraseña
                  </h2>
                  <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
                    {resetStep === 'request'
                      ? 'Escribe tu correo para darte un código temporal de 6 números.'
                      : 'Escribe el código que salió arriba y elige tu nueva contraseña.'}
                  </p>
                </div>

                {resetStep === 'request' ? (
                  <form onSubmit={handleRequestResetCode} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <label style={styles.label}>Tu correo electrónico</label>
                      <input
                        type="email"
                        placeholder="tu.correo@ejemplo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        style={{ ...styles.input, width: '100%' }}
                      />
                    </div>

                    {authError && <div style={styles.authErrorBox}>{authError}</div>}

                    <button type="submit" disabled={authLoading} className="hover-btn" style={styles.primaryBtn}>
                      <span>{authLoading ? 'Generando código...' : 'Obtener código'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {generatedResetCode && (
                      <div style={styles.codePreviewBox}>
                        <div style={{ fontSize: 12, color: '#1e40af', fontWeight: 600 }}>
                          Tu código temporal es:
                        </div>
                        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.18em', color: '#1d4ed8', marginTop: 4 }}>
                          {generatedResetCode}
                        </div>
                      </div>
                    )}

                    <div>
                      <label style={styles.label}>Código de 6 números</label>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="123456"
                        value={resetCodeInput}
                        onChange={(e) => setResetCodeInput(e.target.value)}
                        required
                        style={{ ...styles.input, width: '100%', letterSpacing: '0.15em', fontWeight: 700 }}
                      />
                    </div>

                    <div>
                      <label style={styles.label}>Nueva contraseña (mínimo 6 letras o números)</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={6}
                        style={{ ...styles.input, width: '100%' }}
                      />
                    </div>

                    {authError && <div style={styles.authErrorBox}>{authError}</div>}
                    {authSuccess && <div style={styles.authSuccessBox}>{authSuccess}</div>}

                    <button type="submit" disabled={authLoading} className="hover-btn" style={styles.primaryBtn}>
                      <span>{authLoading ? 'Guardando...' : 'Guardar nueva contraseña'}</span>
                    </button>
                  </form>
                )}
              </>
            ) : (
              <>
                <div style={{ marginBottom: 22 }}>
                  <h2 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800, color: '#0f172a' }}>
                    {authMode === 'login' ? 'Entrar a mi cuenta' : 'Crear cuenta nueva'}
                  </h2>
                  <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
                    {authMode === 'login'
                      ? 'Escribe tu correo y contraseña para ver tus cuadernos.'
                      : 'Regístrate en segundos para guardar tus apuntes.'}
                  </p>
                </div>

                <div style={styles.segmentedControl}>
                  <button
                    type="button"
                    onClick={() => switchAuthView('login')}
                    style={{
                      ...styles.segmentBtn,
                      backgroundColor: authMode === 'login' ? '#ffffff' : 'transparent',
                      color: authMode === 'login' ? '#0f172a' : '#64748b',
                      boxShadow: authMode === 'login' ? '0 1px 3px rgba(15,23,42,0.12)' : 'none',
                    }}
                  >
                    Iniciar sesión
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAuthView('register')}
                    style={{
                      ...styles.segmentBtn,
                      backgroundColor: authMode === 'register' ? '#ffffff' : 'transparent',
                      color: authMode === 'register' ? '#0f172a' : '#64748b',
                      boxShadow: authMode === 'register' ? '0 1px 3px rgba(15,23,42,0.12)' : 'none',
                    }}
                  >
                    Crear cuenta
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {authMode === 'register' && (
                    <div>
                      <label style={styles.label}>Tu nombre</label>
                      <input
                        type="text"
                        placeholder="Ej. Alan Balderrama"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        style={{ ...styles.input, width: '100%' }}
                      />
                    </div>
                  )}

                  <div>
                    <label style={styles.label}>Correo electrónico</label>
                    <input
                      type="email"
                      placeholder="tu.correo@ejemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      style={{ ...styles.input, width: '100%' }}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ ...styles.label, marginBottom: 0 }}>Contraseña</label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchAuthView('recover')}
                          style={styles.forgotLinkBtn}
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      style={{ ...styles.input, width: '100%' }}
                    />
                  </div>

                  {authError && <div style={styles.authErrorBox}>{authError}</div>}
                  {authSuccess && <div style={styles.authSuccessBox}>{authSuccess}</div>}

                  <button type="submit" disabled={authLoading} className="hover-btn" style={styles.primaryBtn}>
                    <span>
                      {authLoading
                        ? 'Entrando...'
                        : authMode === 'login'
                          ? 'Entrar a mis cuadernos'
                          : 'Crear mi cuenta'}
                    </span>
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
      </div>
    );
  }

  const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();
  const reversedNotes = selectedNotebook?.generatedNotes
    ? [...selectedNotebook.generatedNotes].reverse()
    : [];

  return (
    <div style={styles.appShell}>
      <header style={styles.topbar}>
        <div style={styles.topbarLeft}>
          <div style={styles.logoMarkSmall}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <span style={{ fontWeight: 800, fontSize: 16, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Cuadernos IA
          </span>
          {selectedNotebook && (
            <>
              <span style={{ color: '#cbd5e1' }}>/</span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#334155',
                  maxWidth: 320,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {selectedNotebook.title}
              </span>
            </>
          )}
        </div>

        <div style={styles.topbarRight}>
          <div style={styles.userChip}>
            <div style={styles.avatarCircle}>{userInitial}</div>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>
              {user?.name || user?.email}
            </span>
          </div>
          <button onClick={handleLogout} className="hover-btn" style={styles.logoutBtn}>
            Cerrar sesión
          </button>
        </div>
      </header>

      {statusMsg.text && (
        <div
          className="anim-fade-up"
          style={{
            ...styles.toastBar,
            backgroundColor:
              statusMsg.type === 'error'
                ? '#fef2f2'
                : statusMsg.type === 'success'
                  ? '#f0fdf4'
                  : '#eff6ff',
            color:
              statusMsg.type === 'error'
                ? '#b91c1c'
                : statusMsg.type === 'success'
                  ? '#15803d'
                  : '#1d4ed8',
            borderColor:
              statusMsg.type === 'error'
                ? '#fecaca'
                : statusMsg.type === 'success'
                  ? '#bbf7d0'
                  : '#bfdbfe',
          }}
        >
          <span>{statusMsg.text}</span>
          <button
            type="button"
            onClick={() => setStatusMsg({ type: '', text: '' })}
            style={styles.toastClose}
          >
            ×
          </button>
        </div>
      )}

      <div className="studio-layout" style={styles.studioLayout}>
        {/* COLUMNA 1: MIS CUADERNOS */}
        <aside style={styles.panelColumn}>
          <div style={styles.panelHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={styles.panelTitle}>Mis cuadernos</span>
              <span style={styles.pillCount}>{notebooks.length}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="hover-btn"
              style={styles.addSourceBtn}
            >
              + Nuevo
            </button>
          </div>

          <div style={{ padding: '12px 14px 8px' }}>
            <input
              type="text"
              placeholder="Buscar cuaderno..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...styles.searchInput, width: '100%' }}
            />
          </div>

          <div style={styles.scrollArea}>
            {loadingNotebooks ? (
              <p style={{ color: '#64748b', fontSize: 13, padding: 14, margin: 0 }}>
                <span>Cargando tus cuadernos</span> <TypingDots />
              </p>
            ) : filteredNotebooks.length === 0 ? (
              <div className="anim-fade-up" style={styles.emptyLibrary}>
                <p style={{ margin: '0 0 10px', fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
                  {notebooks.length === 0
                    ? 'Todavía no has guardado ningún apunte o archivo.'
                    : 'No se encontró ningún cuaderno con ese nombre.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="hover-btn"
                  style={styles.secondaryActionBtn}
                >
                  + Agregar apuntes
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 14px 16px' }}>
                {filteredNotebooks.map((nb) => {
                  const isActive = nb._id === selectedNotebook?._id;
                  return (
                    <div
                      key={nb._id}
                      onClick={() => setSelectedId(nb._id)}
                      className="hover-lift"
                      style={{
                        ...styles.sourceRow,
                        backgroundColor: isActive ? '#eff6ff' : '#ffffff',
                        borderColor: isActive ? '#60a5fa' : '#e2e8f0',
                      }}
                    >
                      <div
                        style={{
                          ...styles.docIconBox,
                          backgroundColor: isActive ? '#2563eb' : '#f1f5f9',
                          color: isActive ? '#ffffff' : '#475569',
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13.5,
                            color: '#0f172a',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {nb.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                          {nb.generatedNotes?.length || 0} nota(s) •{' '}
                          {nb.sourceText.trim().split(/\s+/).length} palabras
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteNotebook(nb._id, e)}
                        title="Borrar cuaderno"
                        style={styles.trashBtn}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* COLUMNA 2: LECTURA DE APUNTES Y PREGUNTAS */}
        <section style={styles.centerColumn}>
          {!selectedNotebook ? (
            <div className="anim-fade-up" style={styles.emptyCenter}>
              <div style={styles.emptyHeroBadge}>Paso 1 de 2</div>
              <h2 style={{ margin: '12px 0 8px', fontSize: 23, fontWeight: 800, color: '#0f172a' }}>
                Sube tus apuntes o un archivo PDF
              </h2>
              <p style={{ margin: '0 0 22px', color: '#64748b', maxWidth: 430, fontSize: 14.5, lineHeight: 1.6 }}>
                Puedes subir un archivo de tu computadora o pegar el texto de tu clase. Después, la IA
                te ayudará a resumirlo o hacer preguntas de repaso.
              </p>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="hover-btn"
                style={styles.primaryBtn}
              >
                + Crear mi primer cuaderno
              </button>
            </div>
          ) : (
            <>
              <div style={styles.panelHeader}>
                <span style={styles.panelTitle}>Tus apuntes</span>
                <span style={styles.metaPill}>
                  {activeWordCount} palabras • ~{Math.max(1, Math.ceil(activeWordCount / 200))} min de lectura
                </span>
              </div>

              <div className="anim-fade-up" key={selectedNotebook._id} style={styles.readerScroll}>
                <h1 style={styles.editorialTitle}>{selectedNotebook.title}</h1>
                <div style={styles.editorialDivider} />
                <div style={styles.editorialBody}>{selectedNotebook.sourceText}</div>
              </div>

              <div style={styles.askBarContainer}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {QUICK_QUESTIONS.map((qText) => (
                    <button
                      key={qText}
                      type="button"
                      disabled={Boolean(generatingMode)}
                      onClick={() => triggerAiGeneration('consulta', qText)}
                      className="chip-btn"
                      style={styles.quickChip}
                    >
                      {qText}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAskSubmit} style={styles.askInputWrapper}>
                  <input
                    type="text"
                    placeholder="Escribe cualquier pregunta sobre este texto..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    disabled={Boolean(generatingMode)}
                    style={styles.askInput}
                  />
                  <button
                    type="submit"
                    disabled={Boolean(generatingMode) || !question.trim()}
                    className="hover-btn"
                    style={{
                      ...styles.askSendBtn,
                      opacity: Boolean(generatingMode) || !question.trim() ? 0.55 : 1,
                    }}
                  >
                    {generatingMode === 'consulta' ? (
                      <span>
                        Respondiendo <TypingDots />
                      </span>
                    ) : (
                      <span>Preguntar</span>
                    )}
                  </button>
                </form>
              </div>
            </>
          )}
        </section>

        {/* COLUMNA 3: AYUDA CON IA */}
        <aside className="studio-right-panel" style={styles.panelColumn}>
          <div style={styles.panelHeader}>
            <span style={styles.panelTitle}>Ayuda con IA</span>
            {selectedNotebook && (
              <span style={styles.metaPill}>
                {reversedNotes.length} nota(s)
              </span>
            )}
          </div>

          {!selectedNotebook ? (
            <div style={{ padding: 26, textAlign: 'center', color: '#64748b', fontSize: 13.5, lineHeight: 1.55 }}>
              Aquí aparecerán los botones para hacer resúmenes, sacar ideas clave y crear preguntas
              de estudio en cuanto agregues un cuaderno.
            </div>
          ) : (
            <div style={styles.scrollArea}>
              <div style={{ padding: '14px 16px 8px' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                  Elige qué quieres generar:
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {STUDIO_ACTIONS.map((act) => {
                    const isRunning = generatingMode === act.mode;
                    return (
                      <button
                        key={act.mode}
                        type="button"
                        disabled={Boolean(generatingMode)}
                        onClick={() => triggerAiGeneration(act.mode)}
                        className="hover-lift"
                        style={{
                          ...styles.studioActionCard,
                          backgroundColor: isRunning ? act.softBg : '#ffffff',
                          borderColor: isRunning ? act.accent : '#e2e8f0',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>
                            {isRunning ? (
                              <span>
                                Creando nota <TypingDots />
                              </span>
                            ) : (
                              <span>{act.title}</span>
                            )}
                          </span>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: act.accent,
                              backgroundColor: act.softBg,
                              padding: '3px 9px',
                              borderRadius: 999,
                            }}
                          >
                            {isRunning ? 'Trabajando' : 'Usar'}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{act.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ padding: '12px 16px 20px' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                  Tus notas guardadas:
                </div>

                {reversedNotes.length === 0 ? (
                  <div style={styles.emptyNotesBox}>
                    Presiona cualquiera de los botones de arriba para que la IA cree tu primera nota
                    de estudio.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {reversedNotes.map((note, idx) => {
                      const cardKey = note._id || `${note.mode}-${reversedNotes.length - idx}`;
                      const meta = MODE_META[note.mode] || {
                        label: note.mode,
                        bg: '#f1f5f9',
                        color: '#334155',
                      };

                      return (
                        <article key={cardKey} className="anim-fade-up" style={styles.noteCard}>
                          <div style={styles.noteCardHeader}>
                            <span
                              style={{
                                ...styles.noteBadge,
                                backgroundColor: meta.bg,
                                color: meta.color,
                              }}
                            >
                              {meta.label}
                            </span>

                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => handleCopyNote(cardKey, note.aiOutput)}
                                className="hover-btn"
                                style={styles.miniToolBtn}
                                title="Copiar texto"
                              >
                                <span>{copiedId === cardKey ? '✓ Copiado' : 'Copiar'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadNote(note, selectedNotebook.title)}
                                className="hover-btn"
                                style={styles.miniToolBtn}
                                title="Guardar archivo de texto"
                              >
                                <span>Descargar</span>
                              </button>
                            </div>
                          </div>

                          {note.promptQuestion && (
                            <div style={styles.questionCallout}>Pregunta: “{note.promptQuestion}”</div>
                          )}

                          <div style={styles.noteContent}>
                            {(note.aiOutput || '').split('\n').map((line, lineIdx) =>
                              renderFormattedLine(line, lineIdx)
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* VENTANA PARA CREAR NUEVO CUADERNO */}
      {isModalOpen && (
        <div style={styles.modalBackdrop} onClick={() => setIsModalOpen(false)}>
          <div className="anim-modal" style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                  Agregar nuevos apuntes
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: '#64748b' }}>
                  Sube un archivo PDF o de texto, o escribe tus notas abajo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateNotebook} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleFileDrop}
                style={{
                  ...styles.dropzone,
                  backgroundColor: isDraggingFile ? '#dbeafe' : '#eff6ff',
                  borderColor: isDraggingFile ? '#2563eb' : '#93c5fd',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: '#1d4ed8' }}>
                  {readingFile ? (
                    <span>
                      Leyendo archivo <TypingDots />
                    </span>
                  ) : uploadedFileName ? (
                    <span>✓ Archivo listo: {uploadedFileName}</span>
                  ) : (
                    <span>Haz clic aquí o arrastra un archivo (PDF, TXT, CSV, JSON)</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  El texto se copiará automáticamente en el cuadro de abajo
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,text/plain,application/pdf"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>

              <div>
                <label style={styles.label}>Nombre del cuaderno</label>
                <input
                  type="text"
                  placeholder="Ej. Clase de Historia — Tema 3"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{ ...styles.input, width: '100%' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ ...styles.label, marginBottom: 0 }}>Texto de tus apuntes</label>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    {modalWordCount} palabras • {sourceText.length} caracteres
                  </span>
                </div>
                <textarea
                  rows={7}
                  placeholder="Aquí aparecerá el texto de tu archivo o puedes pegar tus apuntes directamente..."
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  style={{ ...styles.textarea, width: '100%' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="hover-btn"
                  style={styles.logoutBtn}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingNotebook || readingFile}
                  className="hover-btn"
                  style={styles.primaryBtn}
                >
                  <span>{savingNotebook ? 'Guardando...' : 'Guardar cuaderno'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  authSplit: {
    minHeight: '100vh',
    display: 'grid',
    gridTemplateColumns: '1.08fr 1fr',
    backgroundColor: '#f8fafc',
  },
  brandPanel: {
    background: 'radial-gradient(circle at top left, #1e3a8a 0%, #0f172a 58%, #090d16 100%)',
    color: '#ffffff',
    padding: '48px 56px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  brandInner: {
    maxWidth: 490,
    margin: '0 auto',
  },
  brandLogoRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.45)',
  },
  brandPill: {
    display: 'inline-block',
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    border: '1px solid rgba(96, 165, 250, 0.35)',
    color: '#bfdbfe',
    padding: '5px 12px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    marginBottom: 16,
  },
  brandTitle: {
    margin: '0 0 16px',
    fontSize: 35,
    lineHeight: 1.18,
    fontWeight: 800,
    letterSpacing: '-0.025em',
  },
  brandSubtitle: {
    margin: 0,
    fontSize: 15,
    lineHeight: 1.65,
    color: '#cbd5e1',
  },
  previewMockCard: {
    marginTop: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    padding: 18,
  },
  mockHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  mockDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  authFormSection: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f4f6f9',
  },
  authCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    padding: 32,
    borderRadius: 18,
    border: '1px solid #e2e8f0',
    boxShadow: '0 16px 36px rgba(15, 23, 42, 0.06)',
  },
  segmentedControl: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
    backgroundColor: '#f1f5f9',
    padding: 4,
    borderRadius: 10,
    marginBottom: 20,
  },
  segmentBtn: {
    padding: '9px 12px',
    border: 'none',
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 600,
    color: '#334155',
    marginBottom: 6,
  },
  forgotLinkBtn: {
    background: 'transparent',
    border: 'none',
    color: '#2563eb',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
    padding: 0,
  },
  backLinkBtn: {
    background: 'transparent',
    border: 'none',
    color: '#475569',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    padding: 0,
  },
  codePreviewBox: {
    backgroundColor: '#eff6ff',
    border: '1px dashed #60a5fa',
    borderRadius: 10,
    padding: '12px 14px',
    textAlign: 'center',
  },
  input: {
    padding: '10px 12px',
    borderRadius: 9,
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 14,
  },
  textarea: {
    padding: '11px 12px',
    borderRadius: 10,
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 13.5,
    resize: 'vertical',
    lineHeight: 1.55,
  },
  primaryBtn: {
    padding: '11px 18px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 9,
    fontWeight: 600,
    fontSize: 14,
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
  },
  authErrorBox: {
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    padding: '10px 12px',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
  },
  authSuccessBox: {
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    padding: '10px 12px',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
  },
  appShell: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f4f6f9',
  },
  topbar: {
    height: 58,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 22px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    flexShrink: 0,
  },
  topbarLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  logoMarkSmall: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topbarRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  userChip: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '4px 12px 4px 5px',
    borderRadius: 999,
  },
  avatarCircle: {
    width: 24,
    height: 24,
    borderRadius: '50%',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtn: {
    padding: '7px 13px',
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  toastBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 22px',
    fontSize: 13,
    fontWeight: 600,
    borderBottom: '1px solid',
  },
  toastClose: {
    background: 'transparent',
    border: 'none',
    fontSize: 18,
    cursor: 'pointer',
    color: 'inherit',
    lineHeight: 1,
  },
  studioLayout: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '290px minmax(0, 1.35fr) minmax(340px, 1fr)',
    gap: 14,
    padding: 14,
    height: 'calc(100vh - 58px)',
  },
  panelColumn: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
  },
  centerColumn: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
  },
  panelHeader: {
    padding: '13px 16px',
    borderBottom: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexShrink: 0,
  },
  panelTitle: {
    fontSize: 13.5,
    fontWeight: 700,
    color: '#0f172a',
  },
  pillCount: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    fontSize: 11.5,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 999,
  },
  metaPill: {
    backgroundColor: '#f8fafc',
    color: '#64748b',
    border: '1px solid #e2e8f0',
    fontSize: 11.5,
    fontWeight: 600,
    padding: '3px 9px',
    borderRadius: 999,
  },
  addSourceBtn: {
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe',
    borderRadius: 8,
    padding: '5px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  searchInput: {
    padding: '8px 11px',
    borderRadius: 9,
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: 13,
  },
  scrollArea: {
    flex: 1,
    overflowY: 'auto',
  },
  emptyLibrary: {
    margin: 14,
    padding: 18,
    borderRadius: 12,
    border: '1px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    textAlign: 'center',
  },
  secondaryActionBtn: {
    backgroundColor: '#ffffff',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe',
    borderRadius: 8,
    padding: '7px 12px',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  sourceRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 10px',
    borderRadius: 11,
    border: '1px solid',
    cursor: 'pointer',
  },
  docIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  trashBtn: {
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    fontSize: 18,
    lineHeight: 1,
    cursor: 'pointer',
    padding: '2px 5px',
  },
  emptyCenter: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    textAlign: 'center',
  },
  emptyHeroBadge: {
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: 700,
    padding: '4px 12px',
    borderRadius: 999,
  },
  readerScroll: {
    flex: 1,
    overflowY: 'auto',
    padding: '24px 32px',
  },
  editorialTitle: {
    fontFamily: "'Newsreader', Georgia, serif",
    fontSize: 28,
    fontWeight: 600,
    color: '#0f172a',
    margin: '0 0 14px',
    lineHeight: 1.25,
  },
  editorialDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginBottom: 18,
  },
  editorialBody: {
    whiteSpace: 'pre-wrap',
    fontSize: 14.5,
    lineHeight: 1.75,
    color: '#334155',
  },
  askBarContainer: {
    padding: '12px 18px',
    borderTop: '1px solid #f1f5f9',
    backgroundColor: '#ffffff',
  },
  quickChip: {
    backgroundColor: '#f8fafc',
    color: '#475569',
    border: '1px solid #e2e8f0',
    borderRadius: 999,
    padding: '4px 11px',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  askInputWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: 12,
    padding: '5px 6px 5px 14px',
  },
  askInput: {
    flex: 1,
    border: 'none',
    backgroundColor: 'transparent',
    fontSize: 13.5,
    color: '#0f172a',
    outline: 'none',
  },
  askSendBtn: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
  },
  studioActionCard: {
    textAlign: 'left',
    padding: '11px 13px',
    borderRadius: 11,
    border: '1px solid',
    cursor: 'pointer',
  },
  emptyNotesBox: {
    padding: 18,
    borderRadius: 11,
    border: '1px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: 13,
    lineHeight: 1.55,
    textAlign: 'center',
  },
  noteCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: 14,
  },
  noteCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  noteBadge: {
    fontSize: 11.5,
    fontWeight: 700,
    padding: '3px 9px',
    borderRadius: 999,
  },
  miniToolBtn: {
    backgroundColor: '#ffffff',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 6,
    padding: '3px 8px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  questionCallout: {
    backgroundColor: '#ffffff',
    borderLeft: '3px solid #7c3aed',
    padding: '6px 10px',
    borderRadius: 6,
    fontSize: 12.5,
    fontWeight: 600,
    color: '#334155',
    marginBottom: 10,
  },
  noteContent: {
    fontSize: 13.5,
    color: '#1e293b',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    zIndex: 50,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    boxShadow: '0 24px 48px rgba(15, 23, 42, 0.22)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalCloseBtn: {
    background: 'transparent',
    border: 'none',
    fontSize: 24,
    color: '#64748b',
    cursor: 'pointer',
    lineHeight: 1,
  },
  dropzone: {
    border: '1.5px dashed #93c5fd',
    borderRadius: 12,
    padding: '16px 14px',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.16s ease',
  },
};