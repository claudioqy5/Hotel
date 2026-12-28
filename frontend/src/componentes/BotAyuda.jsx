import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Send, ArrowRight } from 'lucide-react';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { PREGUNTAS_SUGERIDAS, responderPreguntaBot } from '../utilidades/baseConocimientoBot';
import botHotelImg from '../recursos/bothotel.png';
import './BotAyuda.css';

const TAMANO_BOT = 96;
const MARGEN_BORDE = 12;

function limitarPosicion(x, y) {
  const maxX = Math.max(MARGEN_BORDE, window.innerWidth - TAMANO_BOT - MARGEN_BORDE);
  const maxY = Math.max(MARGEN_BORDE, window.innerHeight - TAMANO_BOT - MARGEN_BORDE);
  return {
    x: Math.min(Math.max(MARGEN_BORDE, x), maxX),
    y: Math.min(Math.max(MARGEN_BORDE, y), maxY)
  };
}

function obtenerPosicionInicial() {
  try {
    const guardada = JSON.parse(localStorage.getItem('bot_ayuda_pos') || 'null');
    if (guardada && Number.isFinite(guardada.x) && Number.isFinite(guardada.y)) {
      return limitarPosicion(guardada.x, guardada.y);
    }
  } catch {
    // Ignora valor inválido en localStorage
  }
  return limitarPosicion(window.innerWidth - TAMANO_BOT - 20, window.innerHeight - TAMANO_BOT - 20);
}

function renderizarTextoFormateado(texto) {
  const lineas = String(texto || '').split('\n');
  return lineas.map((linea, i) => {
    const partes = linea.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <div key={i} className={linea.trim() === '' ? 'bot-linea-vacia' : 'bot-linea'}>
        {partes.map((parte, j) => {
          if (parte.startsWith('**') && parte.endsWith('**')) {
            return <strong key={j}>{parte.slice(2, -2)}</strong>;
          }
          if (parte.startsWith('`') && parte.endsWith('`')) {
            return <code key={j} className="bot-codigo">{parte.slice(1, -1)}</code>;
          }
          return <React.Fragment key={j}>{parte}</React.Fragment>;
        })}
      </div>
    );
  });
}

export default function BotAyuda() {
  const { usuario } = usarAutenticacion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [entrada, setEntrada] = useState('');
  const [posicion, setPosicion] = useState(() => obtenerPosicionInicial());
  const [arrastrando, setArrastrando] = useState(false);
  const [mensajes, setMensajes] = useState(() => [
    {
      id: 1,
      autor: 'bot',
      texto:
        '¡Hola! Soy el asistente del sistema. Pregúntame cómo funciona cualquier sección (por ejemplo, **Caja y Turnos**, **tiempo extra**, **tolerancia** o **Ventas**).',
      tema: null
    }
  ]);

  const finRef = useRef(null);
  const arrastreRef = useRef({
    activo: false,
    movido: false,
    inicioX: 0,
    inicioY: 0,
    origenX: 0,
    origenY: 0
  });

  useEffect(() => {
    if (abierto && finRef.current) {
      finRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mensajes, abierto]);

  useEffect(() => {
    const alRedimensionar = () => {
      setPosicion((prev) => limitarPosicion(prev.x, prev.y));
    };
    window.addEventListener('resize', alRedimensionar);
    return () => window.removeEventListener('resize', alRedimensionar);
  }, []);

  const iniciarArrastre = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    arrastreRef.current = {
      activo: true,
      movido: false,
      inicioX: e.clientX,
      inicioY: e.clientY,
      origenX: posicion.x,
      origenY: posicion.y
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const moverArrastre = (e) => {
    if (!arrastreRef.current.activo) return;
    const dx = e.clientX - arrastreRef.current.inicioX;
    const dy = e.clientY - arrastreRef.current.inicioY;
    if (!arrastreRef.current.movido && Math.hypot(dx, dy) >= 5) {
      arrastreRef.current.movido = true;
      setArrastrando(true);
    }
    if (arrastreRef.current.movido) {
      setPosicion(limitarPosicion(arrastreRef.current.origenX + dx, arrastreRef.current.origenY + dy));
    }
  };

  const finalizarArrastre = (e) => {
    if (!arrastreRef.current.activo) return;
    const fueArrastre = arrastreRef.current.movido;
    arrastreRef.current.activo = false;
    arrastreRef.current.movido = false;
    setArrastrando(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (fueArrastre) {
      setPosicion((prev) => {
        const acotada = limitarPosicion(prev.x, prev.y);
        try {
          localStorage.setItem('bot_ayuda_pos', JSON.stringify(acotada));
        } catch {
          // Ignora error de almacenamiento
        }
        return acotada;
      });
    } else {
      setAbierto((prev) => !prev);
    }
  };

  const enviarPregunta = (textoConsulta) => {
    const limpio = String(textoConsulta || '').trim();
    if (!limpio) return;

    const respuesta = responderPreguntaBot(limpio);
    setMensajes((prev) => [
      ...prev,
      { id: Date.now(), autor: 'usuario', texto: limpio, tema: null },
      { id: Date.now() + 1, autor: 'bot', texto: respuesta.texto, tema: respuesta.tema }
    ]);
    setEntrada('');
  };

  const manejarEnvio = (e) => {
    e.preventDefault();
    enviarPregunta(entrada);
  };

  const puedeIr = (tema) => {
    if (!tema?.ruta) return false;
    if (!tema.roles || tema.roles.length === 0) return true;
    return tema.roles.includes(usuario?.rol);
  };

  const abrirArriba = posicion.y > window.innerHeight * 0.45;
  const alinearDerecha = posicion.x > window.innerWidth / 2;

  const estiloVentana = {
    ...(abrirArriba ? { bottom: TAMANO_BOT + 10 } : { top: TAMANO_BOT + 10 }),
    ...(alinearDerecha ? { right: 0 } : { left: 0 })
  };

  return (
    <div
      className="bot-contenedor"
      style={{
        left: `${posicion.x}px`,
        top: `${posicion.y}px`
      }}
    >
      {abierto && (
        <div className="bot-ventana" style={estiloVentana} role="dialog" aria-label="Asistente de ayuda">
          <div className="bot-cabecera">
            <div className="bot-cabecera-info">
              <div className="bot-avatar">
                <img src={botHotelImg} alt="Asistente" className="bot-avatar-img" />
              </div>
              <div>
                <div className="bot-titulo">Asistente del Sistema</div>
                <div className="bot-subtitulo">Guía rápida para usuarios</div>
              </div>
            </div>
            <button
              type="button"
              className="bot-cerrar"
              aria-label="Cerrar asistente"
              onClick={() => setAbierto(false)}
            >
              <X size={16} />
            </button>
          </div>

          <div className="bot-mensajes">
            {mensajes.map((m) => (
              <div key={m.id} className={`bot-burbuja ${m.autor}`}>
                {renderizarTextoFormateado(m.texto)}
                {m.autor === 'bot' && puedeIr(m.tema) && (
                  <button
                    type="button"
                    className="bot-ir-btn"
                    onClick={() => {
                      navegar(m.tema.ruta);
                      setAbierto(false);
                    }}
                  >
                    Ir a {m.tema.titulo} <ArrowRight size={12} />
                  </button>
                )}
              </div>
            ))}
            <div ref={finRef} />
          </div>

          <div className="bot-sugerencias">
            {PREGUNTAS_SUGERIDAS.map((sug) => (
              <button
                key={sug}
                type="button"
                className="bot-chip"
                onClick={() => enviarPregunta(sug)}
              >
                {sug}
              </button>
            ))}
          </div>

          <form className="bot-entrada-barra" onSubmit={manejarEnvio}>
            <input
              type="text"
              className="campo-entrada bot-input"
              placeholder="Escribe tu pregunta..."
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
            />
            <button type="submit" className="boton boton-primario boton-pequeno" aria-label="Enviar pregunta">
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className={`bot-lanzador ${abierto ? 'abierto' : ''} ${arrastrando ? 'arrastrando' : ''}`}
        aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente de ayuda'}
        title="Clic para abrir · Arrastra para mover"
        onPointerDown={iniciarArrastre}
        onPointerMove={moverArrastre}
        onPointerUp={finalizarArrastre}
        onPointerCancel={finalizarArrastre}
      >
        <img src={botHotelImg} alt="Bot del hotel" className="bot-lanzador-img" draggable={false} />
      </button>
    </div>
  );
}
