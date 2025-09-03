import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, User, Bot, X, RotateCcw } from 'lucide-react';
import { sendText } from '../utils/lex';

const ChatBubble = () => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [hasNewMessage, setHasNewMessage] = useState(false);
    const [sessionId, setSessionId] = useState(null);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    useEffect(() => {
        if (isOpen && messages.length === 0) {
            setMessages([{
                from: "bot",
                text: "Hi! I'm here to help you with navigation and basic information about DALScooter. What would you like to know?"
            }]);
            // Generate new session ID when chat starts
            if (!sessionId) {
                setSessionId(generateSessionId());
            }
        }
    }, [isOpen, sessionId]);

    useEffect(() => {
        const handleOpenChatBubble = () => {
            setIsOpen(true);
        };

        window.addEventListener('openChatBubble', handleOpenChatBubble);

        return () => {
            window.removeEventListener('openChatBubble', handleOpenChatBubble);
        };
    }, []);

    useEffect(() => {
        if (isOpen) {
            setHasNewMessage(false);
        }
    }, [isOpen]);

    const generateSessionId = () => {
        return 'session-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    };

    async function handleSend() {
        if (!input.trim() || isLoading) return;

        const userMessage = input;
        setInput("");
        setIsLoading(true);

        setMessages(m => [...m, { from: "me", text: userMessage }]);

        const currentSessionId = sessionId || generateSessionId();
        if (!sessionId) {
            setSessionId(currentSessionId);
        }

        try {
            const res = await sendText(userMessage, currentSessionId);
            
            if (res.messages && res.messages.length > 0) {
                res.messages.forEach(message => {
                    if (message.contentType === 'PlainText') {
                        setMessages(m => [...m, { from: "bot", text: message.content }]);
                    } else if (message.contentType === 'ImageResponseCard') {
                        setMessages(m => [...m, { 
                            from: "bot", 
                            type: "card",
                            card: message.imageResponseCard 
                        }]);
                    }
                });
            } else {
                setMessages(m => [...m, { from: "bot", text: "Sorry, I couldn't process that request." }]);
            }

            if (!isOpen) {
                setHasNewMessage(true);
            }
        } catch (error) {
            if (error.name === 'DependencyFailedException' || error.includes('Access denied')) {
                setMessages(m => [...m, { from: "bot", text: "It seems I'm having trouble connecting to the service. Please try again after logging in." }]);
            }
            else {
                setMessages(m => [...m, { from: "bot", text: "Sorry, I'm experiencing technical difficulties. Please try again later." }]);
            }

            if (!isOpen) {
                setHasNewMessage(true);
            }
        }

        setIsLoading(false);
    }

    const handleButtonClick = async (buttonValue) => {
        setMessages(m => [...m, { from: "me", text: buttonValue }]);
        setIsLoading(true);

        const currentSessionId = sessionId || generateSessionId();
        if (!sessionId) {
            setSessionId(currentSessionId);
        }

        try {
            const res = await sendText(buttonValue, currentSessionId);
            
            if (res.messages && res.messages.length > 0) {
                res.messages.forEach(message => {
                    if (message.contentType === 'PlainText') {
                        setMessages(m => [...m, { from: "bot", text: message.content }]);
                    } else if (message.contentType === 'ImageResponseCard') {
                        setMessages(m => [...m, { 
                            from: "bot", 
                            type: "card",
                            card: message.imageResponseCard 
                        }]);
                    }
                });
            }
        } catch (error) {
            setMessages(m => [...m, { from: "bot", text: "Sorry, I'm experiencing technical difficulties. Please try again later." }]);
        }

        setIsLoading(false);
    };

    const handleToggle = () => {
        setIsOpen(!isOpen);
    };

    const handleClose = () => {
        setIsOpen(false);
    };

    const handleRestart = () => {
        setMessages([]);
        setSessionId(generateSessionId());
        setHasNewMessage(false);
        
        setTimeout(() => {
            setMessages([{
                from: "bot",
                text: "Hi! I'm here to help you with navigation and basic information about DALScooter. What would you like to know?"
            }]);
        }, 100);
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
            {/* Chat Window */}
            {isOpen && (
                <div className="mb-4 bg-white rounded-xl shadow-2xl border border-gray-200 transition-all duration-300 w-80 h-96">
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 bg-emerald-600 text-white rounded-t-xl">
                        <div className="flex items-center space-x-2">
                            <MessageCircle className="h-5 w-5" />
                            <span className="font-semibold text-sm">DAL Assistant</span>
                        </div>
                        <div className="flex space-x-1">
                            <button
                                onClick={handleRestart}
                                className="hover:bg-emerald-700 p-1 rounded transition-colors"
                                title="Start new conversation"
                            >
                                <RotateCcw className="h-4 w-4" />
                            </button>
                            <button
                                onClick={handleClose}
                                className="hover:bg-emerald-700 p-1 rounded transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="h-64 overflow-y-auto p-4 space-y-3 bg-gradient-to-br from-slate-50 to-gray-50">
                                {messages.map((message, index) => (
                                    <div
                                        key={index}
                                        className={`flex ${message.from === 'me' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        {message.type === 'card' ? (
                                            // Interactive Card Message
                                            <div className="flex items-start space-x-2 max-w-sm">
                                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-white border border-emerald-200 flex items-center justify-center">
                                                    <Bot className="w-3 h-3 text-emerald-600" />
                                                </div>
                                                <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
                                                    <div className="text-sm font-medium text-gray-900 mb-1">
                                                        {message.card.title}
                                                    </div>
                                                    {message.card.subtitle && (
                                                        <div className="text-xs text-gray-600 mb-3">
                                                            {message.card.subtitle}
                                                        </div>
                                                    )}
                                                    <div className="space-y-2">
                                                        {message.card.buttons?.map((button, btnIndex) => (
                                                            <button
                                                                key={btnIndex}
                                                                onClick={() => handleButtonClick(button.value)}
                                                                className="w-full text-left px-3 py-2 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded border border-emerald-200 transition-colors"
                                                            >
                                                                {button.text}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            // Regular Text Message
                                            <div className={`flex items-start space-x-2 max-w-xs ${message.from === 'me' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                                                <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${message.from === 'me' ? 'bg-emerald-600' : 'bg-white border border-emerald-200'
                                                    }`}>
                                                    {message.from === 'me' ? (
                                                        <User className="w-3 h-3 text-white" />
                                                    ) : (
                                                        <Bot className="w-3 h-3 text-emerald-600" />
                                                    )}
                                                </div>
                                                <div className={`px-3 py-2 rounded-lg text-xs leading-relaxed ${message.from === 'me'
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-white text-gray-900 border border-gray-200'
                                                    }`}>
                                                    {message.text}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {/* Loading indicator */}
                                {isLoading && (
                                    <div className="flex justify-start">
                                        <div className="flex items-start space-x-2 max-w-xs">
                                            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-white border border-emerald-200 flex items-center justify-center">
                                                <Bot className="w-3 h-3 text-emerald-600" />
                                            </div>
                                            <div className="bg-white px-3 py-2 rounded-lg border border-gray-200">
                                                <div className="flex space-x-1">
                                                    <div className="w-1 h-1 bg-emerald-400 rounded-full animate-bounce"></div>
                                                    <div className="w-1 h-1 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                                                    <div className="w-1 h-1 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>

                            {/* Input */}
                            <div className="p-3 border-t bg-white rounded-b-xl">
                        <div className="flex space-x-2">
                            <input
                                type="text"
                                placeholder="Type your question..."
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && handleSend()}
                                disabled={isLoading}
                                className="flex-1 px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:border-transparent disabled:opacity-50"
                            />
                            <button
                                onClick={handleSend}
                                disabled={isLoading || !input.trim()}
                                className="bg-emerald-600 text-white px-3 py-2 text-xs rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 font-medium"
                            >
                                Send
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Chat Bubble Button */}
            <button
                onClick={handleToggle}
                className={`relative bg-emerald-600 hover:bg-emerald-700 text-white p-4 rounded-full shadow-lg transition-all duration-300 transform hover:scale-110 ${isOpen ? 'rotate-0' : 'rotate-0'
                    }`}
            >
                <MessageCircle className="h-6 w-6" />

                {/* Notification Badge */}
                {hasNewMessage && !isOpen && (
                    <div className="absolute -top-2 -right-2 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                    </div>
                )}

                {/* Pulse animation for new messages */}
                {hasNewMessage && !isOpen && (
                    <div className="absolute inset-0 rounded-full bg-emerald-400 animate-ping"></div>
                )}
            </button>
        </div>
    );
};

export default ChatBubble;
