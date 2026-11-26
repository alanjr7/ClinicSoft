import { useState, useRef, useEffect } from 'react';
import {
    Bot, Send, Mic, MicOff, Volume2, VolumeX, RotateCcw,
    Sparkles, Calendar, DollarSign, FileSpreadsheet, Package, Activity, Gift, Loader2, User
} from 'lucide-react';
import Layout from '../components/Layout';
import { useClinicAiAgent } from '../../hooks/useClinicAiAgent';
import { MarkdownMessage } from '../components/ai/MarkdownMessage';
import { useAuth } from '../../hooks/useAuth';

const SUGGESTED_CARDS = [
    {
        icon: Calendar,
        title: 'Agenda de hoy',
        desc: 'Ver citas médicas programadas y pacientes del día',
        prompt: '¿Qué citas médicas tenemos programadas para hoy?',
    },
    {
        icon: DollarSign,
        title: 'Resumen financiero',
        desc: 'Ingresos de hoy, del mes y pagos recientes',
        prompt: 'Dame el resumen financiero de ingresos de hoy y de este mes.',
    },
    {
        icon: FileSpreadsheet,
        title: 'Cuentas por cobrar',
        desc: 'Presupuestos aprobados con saldo pendiente',
        prompt: '¿Qué pacientes tienen saldo pendiente en presupuestos aprobados (CxC)?',
    },
    {
        icon: Package,
        title: 'Farmacia y stock bajo',
        desc: 'Alertas de medicamentos e insumos por agotarse',
        prompt: '¿Qué medicamentos o insumos tienen stock bajo en farmacia?',
    },
    {
        icon: Activity,
        title: 'Cirugías próximas',
        desc: 'Quirófano y procedimientos quirúrgicos agendados',
        prompt: '¿Qué cirugías tenemos programadas próximamente?',
    },
    {
        icon: Gift,
        title: 'Paquetes y promos',
        desc: 'Promociones activas y disponibles para pacientes',
        prompt: '¿Cuáles son los paquetes y promociones activas en la clínica?',
    },
];

AiChat.layout = (page: React.ReactNode) => <Layout>{page}</Layout>;

export default function AiChat() {
    const { user } = useAuth();
    const {
        messages,
        isLoadingHistory,
        isProcessing,
        isRecording,
        enableVoiceFeedback,
        error,
        sendMessage,
        resetConversation,
        toggleVoiceInput,
        toggleVoiceFeedback,
    } = useClinicAiAgent(true);

    const [inputValue, setInputValue] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isProcessing]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputValue.trim() || isProcessing) return;
        const text = inputValue;
        setInputValue('');
        sendMessage(text);
    };

    const userInitials = user
        ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U'
        : 'U';

    return (
        <div className="h-full flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120]">
            {/* Top Bar */}
            <div className="px-4 sm:px-6 lg:px-8 py-4 bg-white dark:bg-[#0F172A] border-b border-[#F3F4F6] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-600 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-sky-600/20 shrink-0">
                        <Bot className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-lg sm:text-xl font-bold text-[#111827] dark:text-[#F8FAFC] tracking-tight truncate">
                            Asistente Clínico IA
                        </h1>
                        <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Datos en tiempo real de {user?.tenant_name || 'tu clínica'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={toggleVoiceFeedback}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            enableVoiceFeedback
                                ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
                                : 'bg-white dark:bg-[#111827] border-gray-200 dark:border-[#1E293B] text-[#4B5563] dark:text-[#94A3B8] hover:bg-gray-50 dark:hover:bg-[#1E293B]'
                        }`}
                    >
                        {enableVoiceFeedback ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        <span className="hidden sm:inline">{enableVoiceFeedback ? 'Voz activada' : 'Voz apagada'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={resetConversation}
                        disabled={messages.length === 0 && !isProcessing}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#111827] border border-gray-200 dark:border-[#1E293B] text-[#4B5563] dark:text-[#94A3B8] hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-300 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                        <RotateCcw className="w-4 h-4" />
                        <span>Nueva conversación</span>
                    </button>
                </div>
            </div>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="max-w-4xl mx-auto">
                    {isLoadingHistory ? (
                        <div className="flex items-center justify-center py-20 text-sm text-[#6B7280] dark:text-[#94A3B8] gap-2">
                            <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
                            <span>Cargando historial de conversación...</span>
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="py-6 sm:py-10">
                            <div className="text-center max-w-xl mx-auto mb-8">
                                <div className="w-14 h-14 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto mb-4">
                                    <Sparkles className="w-7 h-7" />
                                </div>
                                <h2 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
                                    Hola{user?.first_name ? `, ${user.first_name}` : ''}. ¿Qué deseas consultar?
                                </h2>
                                <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mt-2">
                                    Pregúntame sobre agenda médica, cirugías, ingresos de caja, cuentas por cobrar, farmacia o paquetes activos.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                {SUGGESTED_CARDS.map((card) => (
                                    <button
                                        key={card.title}
                                        type="button"
                                        onClick={() => sendMessage(card.prompt)}
                                        className="group text-left p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-gray-200/80 dark:border-[#1E293B] hover:border-sky-400 dark:hover:border-sky-500 hover:shadow-md transition-all cursor-pointer"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                                            <card.icon className="w-4 h-4" />
                                        </div>
                                        <p className="text-sm font-semibold text-[#111827] dark:text-white">
                                            {card.title}
                                        </p>
                                        <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-1 leading-relaxed">
                                            {card.desc}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {messages.map((msg) => {
                                const isUser = msg.role === 'user';
                                return (
                                    <div
                                        key={msg.id}
                                        className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                                    >
                                        <div
                                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                                                isUser
                                                    ? 'bg-sky-600 text-white'
                                                    : 'bg-gradient-to-tr from-sky-600 to-cyan-500 text-white'
                                            }`}
                                        >
                                            {isUser ? (
                                                userInitials || <User className="w-4 h-4" />
                                            ) : (
                                                <Bot className="w-4 h-4" />
                                            )}
                                        </div>

                                        <div
                                            className={`max-w-[82%] rounded-2xl px-4 py-3 shadow-xs ${
                                                isUser
                                                    ? 'bg-sky-600 text-white rounded-tr-sm'
                                                    : 'bg-white dark:bg-[#0F172A] text-[#1F2937] dark:text-[#E2E8F0] border border-gray-200/80 dark:border-[#1E293B] rounded-tl-sm'
                                            }`}
                                        >
                                            {isUser ? (
                                                <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                                            ) : (
                                                <MarkdownMessage content={msg.content} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {isProcessing && (
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
                                        <Bot className="w-4 h-4" />
                                    </div>
                                    <div className="bg-white dark:bg-[#0F172A] border border-gray-200/80 dark:border-[#1E293B] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                                        <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                                        <span>Analizando información de la clínica...</span>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Input Bar */}
            <div className="px-4 sm:px-6 lg:px-8 py-4 bg-white dark:bg-[#0F172A] border-t border-[#F3F4F6] dark:border-[#1E293B] shrink-0">
                <div className="max-w-4xl mx-auto">
                    {error && (
                        <div className="mb-2.5 px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-600 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => toggleVoiceInput((text) => sendMessage(text))}
                            title={isRecording ? 'Detener micrófono' : 'Dictar por voz'}
                            className={`p-3 rounded-xl transition-colors cursor-pointer shrink-0 ${
                                isRecording
                                    ? 'bg-red-500 text-white animate-pulse'
                                    : 'bg-gray-100 dark:bg-[#1E293B] text-[#4B5563] dark:text-[#94A3B8] hover:text-sky-600 dark:hover:text-sky-400'
                            }`}
                        >
                            {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                        </button>

                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder={
                                isRecording
                                    ? 'Escuchando tu consulta...'
                                    : 'Escribe tu consulta (ej. "¿Cuánto cobramos hoy?", "¿Qué citas hay mañana?")...'
                            }
                            disabled={isProcessing}
                            className="flex-1 bg-gray-100 dark:bg-[#1E293B] text-[#111827] dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-400 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                        />

                        <button
                            type="submit"
                            disabled={!inputValue.trim() || isProcessing}
                            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-sm font-medium transition-colors cursor-pointer shrink-0 shadow-sm"
                        >
                            <Send className="w-4 h-4" />
                            <span className="hidden sm:inline">Enviar</span>
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
