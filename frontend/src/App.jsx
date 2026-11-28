import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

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
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [notebooks, setNotebooks] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [aiMode, setAiMode] = useState('resumen');
  const [question, setQuestion] = useState('');
  const [loadingNotebooks, setLoadingNotebooks] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const selectedNotebook = notebooks.find((n) => n._id === selectedId) || null;

  async function fetchNotebooks(currentToken = token) {
    if (!currentToken) return;
    setLoadingNotebooks(true);
    try {
      const res = await fetch(`${API_URL}/api/notebooks`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al cargar cuadernos');
      setNotebooks(data);
      if (data.length > 0 && !selectedId) {
        setSelectedId(data[0]._id);
      }
    } catch (err) {
      setStatusMsg(err.message);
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
      if (!res.ok) throw new Error(data.message || 'Error de autenticación');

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

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setNotebooks([]);
    setSelectedId('');
  }

  async function handleCreateNotebook(e) {
    e.preventDefault();
    setStatusMsg('');
    if (!title.trim() || !sourceText.trim()) {
      setStatusMsg('Escribe un título y el texto fuente del cuaderno.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/notebooks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title, sourceText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo crear el cuaderno');

      setNotebooks((prev) => [data, ...prev]);
      setSelectedId(data._id);
      setTitle('');
      setSourceText('');
      setStatusMsg('Cuaderno creado correctamente.');
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function handleGenerateAi(e) {
    e.preventDefault();
    if (!selectedNotebook) return;
    setGeneratingAi(true);
    setStatusMsg('');

    try {
      const res = await fetch(`${API_URL}/api/notebooks/${selectedNotebook._id}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: aiMode, question }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.message || 'Error al generar con IA');

      setNotebooks((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
      setQuestion('');
      setStatusMsg('Respuesta generada con IA y guardada en tu cuaderno.');
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setGeneratingAi(false);
    }
  }

  if (!token) {
    return (
      <div style={styles.authContainer}>
        <div style={styles.authCard}>
          <h1 style={{ marginTop: 0, color: '#0f172a' }}>Cuadernos IA</h1>
          <p style={{ color: '#475569' }}>
            {authMode === 'login'
              ? 'Inicia sesión para acceder a tus cuadernos y resúmenes con IA.'
              : 'Crea una cuenta para guardar tus cuadernos y generar resúmenes.'}
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              style={{
                ...styles.tabBtn,
                backgroundColor: authMode === 'login' ? '#2563eb' : '#e2e8f0',
                color: authMode === 'login' ? '#ffffff' : '#0f172a',
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              style={{
                ...styles.tabBtn,
                backgroundColor: authMode === 'register' ? '#2563eb' : '#e2e8f0',
                color: authMode === 'register' ? '#ffffff' : '#0f172a',
              }}
            >
              Registrarse
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {authMode === 'register' && (
              <input
                type="text"
                placeholder="Tu nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                style={styles.input}
              />
            )}
            <input
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />
            <input
              type="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />
            {authError && <p style={{ color: '#dc2626', margin: 0, fontWeight: 600 }}>{authError}</p>}
            <button type="submit" disabled={authLoading} style={styles.primaryBtn}>
              {authLoading
                ? 'Procesando...'
                : authMode === 'login'
                  ? 'Entrar'
                  : 'Crear cuenta'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.appShell}>
      <header style={styles.header}>
        <div style={{ color: '#0f172a' }}>
          <strong>Cuadernos IA</strong> — Hola, {user?.name || user?.email}
        </div>
        <button onClick={handleLogout} style={styles.secondaryBtn}>
          Cerrar sesión
        </button>
      </header>

      {statusMsg && <div style={styles.banner}>{statusMsg}</div>}

      <div style={styles.grid}>
        <aside style={styles.panel}>
          <h2 style={styles.h2}>Nuevo Cuaderno</h2>
          <form onSubmit={handleCreateNotebook} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              placeholder="Título del cuaderno (ej. Redes de Computadoras)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={styles.input}
            />
            <textarea
              rows={5}
              placeholder="Pega aquí tu texto, apuntes o lectura..."
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              style={styles.textarea}
            />
            <button type="submit" style={styles.primaryBtn}>
              Guardar cuaderno
            </button>
          </form>

          <h3 style={{ ...styles.h2, marginTop: 24 }}>Mis Cuadernos</h3>
          {loadingNotebooks ? (
            <p style={{ color: '#334155' }}>Cargando...</p>
          ) : notebooks.length === 0 ? (
            <p style={{ color: '#475569' }}>Aún no tienes cuadernos creados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {notebooks.map((nb) => (
                <button
                  key={nb._id}
                  onClick={() => setSelectedId(nb._id)}
                  style={{
                    ...styles.notebookItem,
                    borderColor: nb._id === selectedId ? '#2563eb' : '#cbd5e1',
                    backgroundColor: nb._id === selectedId ? '#dbeafe' : '#ffffff',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{nb.title}</div>
                  <div style={{ fontSize: 12, color: '#334155' }}>
                    {nb.generatedNotes?.length || 0} generación(es) con IA
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>

        <main style={styles.panel}>
          {!selectedNotebook ? (
            <p style={{ color: '#475569' }}>Crea o selecciona un cuaderno para generar contenido con IA.</p>
          ) : (
            <>
              <h2 style={styles.h2}>{selectedNotebook.title}</h2>
              <details style={{ marginBottom: 16 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#1e293b' }}>
                  Ver texto fuente
                </summary>
                <p style={styles.sourceBox}>{selectedNotebook.sourceText}</p>
              </details>

              <form onSubmit={handleGenerateAi} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <select
                    value={aiMode}
                    onChange={(e) => setAiMode(e.target.value)}
                    style={styles.select}
                  >
                    <option value="resumen">Resumen estructurado</option>
                    <option value="puntos_clave">Puntos clave</option>
                    <option value="quiz">Preguntas de repaso (Quiz)</option>
                    <option value="consulta">Pregunta específica sobre el texto</option>
                  </select>

                  {aiMode === 'consulta' && (
                    <input
                      type="text"
                      placeholder="Escribe tu pregunta sobre el texto..."
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      style={{ ...styles.input, flex: 1 }}
                    />
                  )}

                  <button type="submit" disabled={generatingAi} style={styles.primaryBtn}>
                    {generatingAi ? 'Generando con IA...' : 'Generar con IA'}
                  </button>
                </div>
              </form>

              <h3 style={{ ...styles.h2, marginTop: 24 }}>Resultados generados</h3>
              {(!selectedNotebook.generatedNotes || selectedNotebook.generatedNotes.length === 0) ? (
                <p style={{ color: '#475569' }}>Aún no has generado resúmenes ni notas en este cuaderno.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[...selectedNotebook.generatedNotes].reverse().map((note, idx) => (
                    <div key={note._id || idx} style={styles.noteCard}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1d4ed8', marginBottom: 6 }}>
                        MODO: {note.mode.toUpperCase()}
                        {note.promptQuestion ? ` — "${note.promptQuestion}"` : ''}
                      </div>
                      <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5, color: '#0f172a' }}>
                        {note.aiOutput}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

const styles = {
  authContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    padding: 16,
  },
  authCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    color: '#0f172a',
    padding: 24,
    borderRadius: 12,
    boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
  },
  tabBtn: {
    flex: 1,
    padding: '9px 12px',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    fontWeight: 700,
  },
  input: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #94a3b8',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 14,
  },
  textarea: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #94a3b8',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 14,
    resize: 'vertical',
  },
  select: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #94a3b8',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 14,
  },
  primaryBtn: {
    padding: '10px 16px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    fontWeight: 700,
  },
  secondaryBtn: {
    padding: '8px 14px',
    backgroundColor: '#e2e8f0',
    color: '#0f172a',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    fontWeight: 700,
  },
  appShell: {
    minHeight: '100vh',
    backgroundColor: '#0f172a',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '14px 24px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    borderBottom: '1px solid #cbd5e1',
  },
  banner: {
    backgroundColor: '#fef3c7',
    color: '#78350f',
    padding: '10px 24px',
    fontSize: 14,
    fontWeight: 600,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(280px, 380px) 1fr',
    gap: 20,
    padding: 24,
    alignItems: 'start',
  },
  panel: {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    padding: 20,
    borderRadius: 12,
    border: '1px solid #cbd5e1',
  },
  h2: {
    marginTop: 0,
    fontSize: 18,
    color: '#0f172a',
  },
  notebookItem: {
    textAlign: 'left',
    padding: 12,
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    cursor: 'pointer',
  },
  sourceBox: {
    backgroundColor: '#f1f5f9',
    color: '#0f172a',
    padding: 12,
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    whiteSpace: 'pre-wrap',
    fontSize: 14,
  },
  noteCard: {
    padding: 14,
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
  },
};