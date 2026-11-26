import { useState, useRef, useEffect } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    Bot, X, Send, Mic, MicOff, Volume2, VolumeX,
    RotateCcw, Maximize2, Sparkles, Loader2
} from 'lucide-react';
import { useClinicAiAgent } from '../../../hooks/useClinicAiAgent';
import { MarkdownMessage } from './MarkdownMessage';

const QUICK_PROMPTS = [
    { label: 'Citas de hoy', prompt: '¿Qué citas médicas tenemos programadas para hoy?' },
    { label: 'Resumen financiero', prompt: 'Dame el resumen financiero de ingresos de hoy y este mes.' },
    { label: 'Cuentas por cobrar', prompt: '¿Cuáles son las cuentas por cobrar o presupuestos con saldo pendiente?' },
    { label: 'Stock bajo', prompt: '¿Qué medicamentos o insumos tienen stock bajo en farmacia?' },
];

export function AiFloatingWidget() {
    const { url } = usePage();
    const {
        isOpen,
        setIsOpen,
        messages,
        isProcessing,
        isRecording,
        enableVoiceFeedback,
        error,
        loadHistory,
        sendMessage,
        resetConversation,
        toggleVoiceInput,
        toggleVoiceFeedback,
    } = useClinicAiAgent(false);

    const [inputValue, setInputValue] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const hasOpenedOnceRef = useRef(false);

    useEffect(() => {
        if (isOpen && !hasOpenedOnceRef.current) {
            hasOpenedOnceRef.current = true;
            loadHistory();
        }
    }, [isOpen, loadHistory]);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isProcessing, isOpen]);

    // Ocultar el widget flotante cuando ya estamos en la página completa de Chat IA
    if (url.startsWith('/ai-chat')) {
        return null;
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputValue.trim() || isProcessing) return;
        const text = inputValue;
        setInputValue('');
        sendMessage(text);
    };

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
            {/* Ventana de Chat Flotante */}
            {isOpen && (
                <div className="mb-3 w-[92vw] sm:w-[400px] h-[540px] max-h-[80vh] rounded-2xl bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl border border-gray-200/80 dark:border-[#1E293B] shadow-2xl shadow-sky-900/15 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
                    {/* Header */}
                    <div className="px-4 py-3 bg-gradient-to-r from-sky-600 to-cyan-600 text-white flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                                <Bot className="w-5 h-5 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold leading-tight truncate">Asistente Clínico IA</h3>
                                <p className="text-[11px] text-sky-100 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                                    Conectado a tu clínica
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={toggleVoiceFeedback}
                                title={enableVoiceFeedback ? 'Desactivar lectura por voz' : 'Activar lectura por voz'}
                                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                            >
                                {enableVoiceFeedback ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-80" />}
                            </button>
                            <button
                                type="button"
                                onClick={resetConversation}
                                title="Nueva conversación"
                                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                            >
                                <RotateCcw className="w-4 h-4" />
                            </button>
                            <Link
                                href="/ai-chat"
                                onClick={() => setIsOpen(false)}
                                title="Abrir en pantalla completa"
                                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
                            >
                                <Maximize2 className="w-4 h-4" />
                            </Link>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Cerrar"
                                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Mensajes */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] dark:bg-[#0B1120]">
                        {messages.length === 0 ? (
                            <div className="h-full flex flex-col justify-center items-center text-center px-2">
                                <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
                                    <Sparkles className="w-6 h-6" />
                                </div>
                                <p className="text-sm font-semibold text-[#111827] dark:text-white">
                                    ¿En qué te ayudo hoy?
                                </p>
                                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-1 mb-4 max-w-[280px]">
                                    Consulta citas, ingresos, cuentas por cobrar, cirugías o stock de farmacia al instante.
                                </p>
                                <div className="grid grid-cols-2 gap-2 w-full">
                                    {QUICK_PROMPTS.map((q) => (
                                        <button
                                            key={q.label}
                                            type="button"
                                            onClick={() => sendMessage(q.prompt)}
                                            className="text-left px-3 py-2 rounded-xl bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] hover:border-sky-400 dark:hover:border-sky-500 text-xs font-medium text-[#374151] dark:text-[#E2E8F0] transition-colors cursor-pointer shadow-xs"
                                        >
                                            {q.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <>
                                {messages.map((msg) => {
                                    const isUser = msg.role === 'user';
                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                                        >
                                            <div
                                                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                                                    isUser
                                                        ? 'bg-sky-600 text-white rounded-br-sm'
                                                        : 'bg-white dark:bg-[#0F172A] text-[#1F2937] dark:text-[#E2E8F0] border border-gray-200/80 dark:border-[#1E293B] rounded-bl-sm'
                                                }`}
                                            >
                                                {isUser ? (
                                                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                                                ) : (
                                                    <MarkdownMessage content={msg.content} />
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}

                                {isProcessing && (
                                    <div className="flex justify-start">
                                        <div className="bg-white dark:bg-[#0F172A] border border-gray-200/80 dark:border-[#1E293B] rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                                            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                                            <span>Consultando datos de la clínica...</span>
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </>
                        )}
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-900/50 text-xs text-red-600 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    {/* Input */}
                    <form
                        onSubmit={handleSubmit}
                        className="p-3 bg-white dark:bg-[#0F172A] border-t border-gray-200/80 dark:border-[#1E293B] flex items-center gap-2 shrink-0"
                    >
                        <button
                            type="button"
                            onClick={() => toggleVoiceInput((text) => sendMessage(text))}
                            title={isRecording ? 'Detener micrófono' : 'Hablar con el asistente'}
                            className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                                isRecording
                                    ? 'bg-red-500 text-white animate-pulse'
                                    : 'bg-gray-100 dark:bg-[#1E293B] text-[#4B5563] dark:text-[#94A3B8] hover:text-sky-600'
                            }`}
                        >
                            {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>

                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder={isRecording ? 'Escuchando...' : 'Pregunta algo sobre tu clínica...'}
                            disabled={isProcessing}
                            className="flex-1 bg-gray-100 dark:bg-[#1E293B] text-[#111827] dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-400 text-sm rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                        />

                        <button
                            type="submit"
                            disabled={!inputValue.trim() || isProcessing}
                            className="p-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </form>
                </div>
            )}

            {/* Botón Flotante */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label="Abrir Asistente Clínico IA"
                className="group relative w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-600 to-cyan-500 hover:from-sky-700 hover:to-cyan-600 text-white shadow-xl shadow-sky-600/30 flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
                {isOpen ? (
                    <X className="w-6 h-6" />
                ) : (
                    <>
                        <Bot className="w-6 h-6" />
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white dark:border-[#0B1120]" />
                    </>
                )}
            </button>
        </div>
    );
}
