/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX, RefreshCw, Send, MessageSquare, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getGeminiResponse, generateImage } from './services/geminiService';
import { getOpenAIResponse } from './services/openaiService';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  timestamp: Date;
}

export default function App() {
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isWaitingForPhotoPrompt, setIsWaitingForPhotoPrompt] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [showSettings, setShowSettings] = useState(false);
  const [aiModel, setAiModel] = useState<'gemini' | 'openai'>('gemini');
  const [isAlwaysListening, setIsAlwaysListening] = useState(false);
  
  const recognitionRef = useRef<any>(null);
  const isAlwaysListeningRef = useRef(false);
  const isThinkingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isAlwaysListeningRef.current = isAlwaysListening;
  }, [isAlwaysListening]);

  useEffect(() => {
    isThinkingRef.current = isThinking;
  }, [isThinking]);

  useEffect(() => {
    // Load voices
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
      
      // Try to find a good default (prefer Sinhala or a clear English female voice)
      const siVoice = voices.find(v => v.lang.startsWith('si'));
      const femaleVoice = voices.find(v => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('google uk english female'));
      
      if (siVoice) setSelectedVoice(siVoice.name);
      else if (femaleVoice) setSelectedVoice(femaleVoice.name);
      else if (voices.length > 0) setSelectedVoice(voices[0].name);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    // Initial Greeting
    const timer = setTimeout(() => {
      const initialMsg: Message = {
        role: 'assistant',
        content: "හලෝ! මම Luna. ඔයාට friendly කතා කරන්න සූදානම්. මට පුළුවන් YouTube එකේ සින්දු ප්ලේ කරන්න, WhatsApp මැසේජ් යවන්න වගේ ගොඩක් දේවල් කරන්න.",
        timestamp: new Date(),
      };
      setMessages([initialMsg]);
      speak("හලෝ! මම Luna. ඔයාට friendly කතා කරන්න සූදානම්. මට පුළුවන් YouTube එකේ සින්දු ප්ලේ කරන්න, WhatsApp මැසේජ් යවන්න වගේ ගොඩක් දේවල් කරන්න.");
    }, 1000);

    // Initialize Speech Recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'si-LK';

      recognitionRef.current.onresult = async (event: any) => {
        const current = event.resultIndex;
        const transcriptText = event.results[current][0].transcript;
        setTranscript(transcriptText);
        
        if (event.results[current].isFinal) {
          const lowerTranscript = transcriptText.toLowerCase();
          
          if (lowerTranscript.includes('නවත්තන්න') || lowerTranscript.includes('stop')) {
            const goodbye = "හරි. නැවත හමුවෙමු. ඔබට සුබ දවසක්!";
            setMessages(prev => [...prev, { role: 'assistant', content: goodbye, timestamp: new Date() }]);
            await speak(goodbye);
            setIsListening(false);
            setIsAlwaysListening(false);
            setTranscript('');
            return;
          }

          // Automation Logic (pywhatkit style)
          if (lowerTranscript.includes('play') && lowerTranscript.includes('youtube')) {
            const song = lowerTranscript.replace('play', '').replace('on youtube', '').replace('youtube එකේ', '').replace('play කරන්න', '').trim();
            const msg = `${song} YouTube එකේ play කරනවා`;
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(song)}`, '_blank');
            setTranscript('');
            return;
          }

          if (lowerTranscript.includes('search') || lowerTranscript.includes('හොයන්න')) {
            const query = lowerTranscript.replace('search', '').replace('හොයන්න', '').replace('google එකේ', '').trim();
            const msg = `${query} ගැන Google එකේ හොයනවා`;
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
            setTranscript('');
            return;
          }

          if (lowerTranscript.includes('whatsapp message') || lowerTranscript.includes('මැසේජ් එකක්')) {
            const msg = "WhatsApp open කරනවා. ඔබට අවශ්‍ය කෙනාට මැසේජ් එක යවන්න.";
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open('https://web.whatsapp.com', '_blank');
            setTranscript('');
            return;
          }

          // App Opening Logic
          if (lowerTranscript.includes('whatsapp')) {
            const msg = "WhatsApp open කරනවා";
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open('https://web.whatsapp.com', '_blank');
            setTranscript('');
            return;
          }
          
          if (lowerTranscript.includes('youtube')) {
            const msg = "YouTube open කරනවා";
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open('https://www.youtube.com', '_blank');
            setTranscript('');
            return;
          }

          if (lowerTranscript.includes('facebook')) {
            const msg = "Facebook open කරනවා";
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            window.open('https://www.facebook.com', '_blank');
            setTranscript('');
            return;
          }

          if (lowerTranscript.includes('camera')) {
            const msg = "Camera open කරනවා";
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            setTranscript('');
            return;
          }

          if (lowerTranscript.includes('time') || lowerTranscript.includes('වෙලාව')) {
            const now = new Date();
            const timeStr = now.toLocaleTimeString('si-LK', { hour: '2-digit', minute: '2-digit' });
            const msg = `දැන් වෙලාව ${timeStr}.`;
            setMessages(prev => [...prev, { role: 'user', content: transcriptText, timestamp: new Date() }]);
            setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
            await speak(msg);
            setTranscript('');
            return;
          }

          handleSendMessage(transcriptText);
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
        // Background mode logic: Restart listening if always listening is on and not thinking
        if (isAlwaysListeningRef.current && !isThinkingRef.current) {
          setTimeout(() => {
            if (isAlwaysListeningRef.current && !isThinkingRef.current) {
              try {
                recognitionRef.current?.start();
                setIsListening(true);
              } catch (e) {
                console.log("Recognition restart failed", e);
              }
            }
          }, 300);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'network') {
          setError("ජාල සම්බන්ධතාවයේ දෝෂයක් (Network Error). කරුණාකර ඔබගේ අන්තර්ජාල සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න.");
        } else if (event.error === 'not-allowed') {
          setError("මයික්‍රොෆෝනය භාවිතා කිරීමට අවසර නැත. කරුණාකර අවසර ලබා දී නැවත උත්සාහ කරන්න.");
        } else {
          setError(`Speech recognition error: ${event.error}`);
        }
        setIsListening(false);
      };
    } else {
      setError("Speech recognition not supported in this browser.");
    }

    return () => {
      clearTimeout(timer);
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const cleanText = (text: string) => {
    // Similar to re.sub(r'[^a-zA-Z0-9\sඅ-ඓඋ-ෆ,.?!]','', text)
    return text.replace(/[^a-zA-Z0-9\sඅ-ඓඋ-ෆ,.?!]/g, '');
  };

  const toggleListening = () => {
    if (isListening) {
      setIsAlwaysListening(false); // Turn off background mode if manually stopped
      recognitionRef.current?.stop();
    } else {
      setError(null);
      setTranscript('');
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (e) {
        console.error("Failed to start recognition", e);
      }
    }
  };

  const speak = (text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (isMuted) {
        resolve();
        return;
      }
      
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();
      
      // Pause listening while speaking to avoid Luna hearing herself
      if (isListening) {
        recognitionRef.current?.stop();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      
      // Use selected voice if available
      const voice = availableVoices.find(v => v.name === selectedVoice);
      if (voice) {
        utterance.voice = voice;
      } else {
        utterance.lang = 'si'; // Fallback to Sinhala
      }
      
      utterance.rate = 1.0;
      utterance.pitch = 1.1; // Slightly higher for Luna
      utterance.volume = 1.0;

      utterance.onend = () => {
        // Resume listening if background mode is on
        if (isAlwaysListeningRef.current && !isThinkingRef.current) {
          try {
            recognitionRef.current?.start();
            setIsListening(true);
          } catch (e) {
            console.log("Recognition restart after speech failed", e);
          }
        }
        resolve();
      };

      utterance.onerror = (e) => {
        console.error("Speech synthesis error", e);
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return;

    const cleanedText = cleanText(text);
    if (!cleanedText.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: cleanedText,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setTranscript('');
    setMessageInput('');
    setIsThinking(true);

    try {
      const lowerText = text.toLowerCase();

      // Automation Logic (pywhatkit style) for text input
      if (lowerText.includes('play') && lowerText.includes('youtube')) {
        const song = lowerText.replace('play', '').replace('on youtube', '').replace('youtube එකේ', '').replace('play කරන්න', '').trim();
        const msg = `${song} YouTube එකේ play කරනවා`;
        setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
        speak(msg);
        window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(song)}`, '_blank');
        setIsThinking(false);
        return;
      }

      if (lowerText.includes('search') || lowerText.includes('හොයන්න')) {
        const query = lowerText.replace('search', '').replace('හොයන්න', '').replace('google එකේ', '').trim();
        const msg = `${query} ගැන Google එකේ හොයනවා`;
        setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
        speak(msg);
        window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
        setIsThinking(false);
        return;
      }

      if (lowerText.includes('whatsapp message') || lowerText.includes('මැසේජ් එකක්')) {
        const msg = "WhatsApp open කරනවා. ඔබට අවශ්‍ය කෙනාට මැසේජ් එක යවන්න.";
        setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
        speak(msg);
        window.open('https://web.whatsapp.com', '_blank');
        setIsThinking(false);
        return;
      }

      if (isWaitingForPhotoPrompt) {
        setIsWaitingForPhotoPrompt(false);
        const generatingMsg = "photo එක generate කරනවා";
        await speak(generatingMsg);
        
        const imageUrl = await generateImage(text);
        if (imageUrl) {
          const assistantMessage: Message = {
            role: 'assistant',
            content: "photo එක ready",
            imageUrl: imageUrl,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, assistantMessage]);
          await speak("photo එක ready");
        } else {
          throw new Error("Failed to generate image");
        }
        return;
      }

      const imageKeywords = ['photo', 'image', 'පින්තූරයක්', 'ඡායාරූපයක්', 'draw', 'paint', 'නිර්මාණය', 'අඳින්න', 'සිතුවමක්', 'පින්තූර'];
      const isImageRequest = imageKeywords.some(keyword => lowerText.includes(keyword));

      if (isImageRequest) {
        // If the user just said "photo" or "image" without a description, ask for one
        if (lowerText.trim() === 'photo' || lowerText.trim() === 'image' || lowerText.trim() === 'පින්තූරයක්' || lowerText.trim() === 'ඡායාරූපයක්') {
          const msg = "photo description එක කියන්න";
          setMessages(prev => [...prev, { role: 'assistant', content: msg, timestamp: new Date() }]);
          await speak(msg);
          setIsWaitingForPhotoPrompt(true);
          return;
        }

        // Otherwise, generate directly
        const generatingMsg = "photo එක generate කරනවා";
        await speak(generatingMsg);
        
        const imageUrl = await generateImage(text);
        if (imageUrl) {
          const assistantMessage: Message = {
            role: 'assistant',
            content: "photo එක ready",
            imageUrl: imageUrl,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, assistantMessage]);
          await speak("photo එක ready");
        } else {
          throw new Error("Failed to generate image");
        }
      } else {
        let aiResponse = "";
        const history = messages.map(m => ({ role: m.role, content: m.content }));
        
        if (aiModel === 'openai') {
          aiResponse = await getOpenAIResponse(text, history);
        } else {
          aiResponse = await getGeminiResponse(text, history);
        }

        if (aiResponse.includes("I don't understand") || aiResponse.includes("තේරෙන්නේ නැ")) {
           const fallback = "මට එ command එක තේරෙන්නේ නැ.";
           setMessages(prev => [...prev, { role: 'assistant', content: fallback, timestamp: new Date() }]);
           await speak(fallback);
        } else {
          const assistantMessage: Message = {
            role: 'assistant',
            content: aiResponse,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, assistantMessage]);
          await speak(aiResponse);
        }
      }
    } catch (err) {
      setError("සමාවන්න, මට එම ඉල්ලීම ඉටු කිරීමට නොහැකි වුණා.");
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05050a] text-white font-sans selection:bg-indigo-500/30">
      {/* Background Atmosphere */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-900/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-900/10 blur-[120px] rounded-full" />
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-[0.02]" />
      </div>

      <main className="relative z-10 max-w-2xl mx-auto px-6 py-12 flex flex-col h-screen">
        {/* Header */}
        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(99,102,241,0.1)]">
              <Sparkles className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">LUNA</h1>
              <p className="text-xs text-zinc-500 font-mono uppercase tracking-widest">System Active</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 hover:bg-white/5 rounded-lg transition-colors ${showSettings ? 'text-indigo-400' : 'text-zinc-400 hover:text-white'}`}
              title="Luna Settings"
            >
              <Sparkles className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 hover:bg-white/5 rounded-lg transition-colors text-zinc-400 hover:text-white"
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Settings Panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mb-8 bg-zinc-900/50 border border-white/5 rounded-2xl overflow-hidden"
            >
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-zinc-300">Luna Voice Settings</h3>
                  <button onClick={() => setShowSettings(false)} className="text-xs text-zinc-500 hover:text-white">Close</button>
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-500 uppercase tracking-wider">Background Mode (Always Listening)</label>
                  <div className="flex items-center justify-between bg-black border border-white/10 rounded-lg p-2">
                    <span className="text-[10px] text-zinc-400">Luna will listen continuously</span>
                    <button
                      onClick={() => {
                        const newState = !isAlwaysListening;
                        setIsAlwaysListening(newState);
                        if (newState && !isListening) {
                          recognitionRef.current?.start();
                          setIsListening(true);
                        }
                      }}
                      className={`w-10 h-5 rounded-full transition-all relative ${isAlwaysListening ? 'bg-indigo-500' : 'bg-zinc-800'}`}
                    >
                      <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${isAlwaysListening ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-500 uppercase tracking-wider">AI Model (Brain)</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAiModel('gemini')}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-medium transition-all ${aiModel === 'gemini' ? 'bg-indigo-500 text-black' : 'bg-black border border-white/10 text-zinc-500'}`}
                    >
                      Google Gemini
                    </button>
                    <button
                      onClick={() => setAiModel('openai')}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-medium transition-all ${aiModel === 'openai' ? 'bg-indigo-500 text-black' : 'bg-black border border-white/10 text-zinc-500'}`}
                    >
                      OpenAI GPT-4
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-500 uppercase tracking-wider">Select Voice</label>
                  <select 
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-lg p-2 text-xs text-zinc-300 outline-none focus:border-indigo-500/50"
                  >
                    {availableVoices.map((voice, i) => (
                      <option key={i} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 w-[100%]" />
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">Volume: 100%</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto mb-8 space-y-6 scrollbar-hide">
          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] p-4 rounded-2xl ${
                  msg.role === 'user' 
                    ? 'bg-indigo-500/10 border border-indigo-500/20 text-indigo-50 shadow-[0_0_10px_rgba(99,102,241,0.05)]' 
                    : 'bg-zinc-900/50 border border-white/5 text-zinc-200'
                }`}>
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                  {msg.imageUrl && (
                    <div className="mt-3 rounded-xl overflow-hidden border border-white/10">
                      <img 
                        src={msg.imageUrl} 
                        alt="Generated" 
                        className="w-full h-auto object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <span className="text-[10px] mt-2 block opacity-40 font-mono">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {transcript && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-end"
            >
              <div className="max-w-[85%] p-4 rounded-2xl bg-indigo-500/5 border border-dashed border-indigo-500/30 text-indigo-200/60 italic">
                <p className="text-sm">{transcript}</p>
              </div>
            </motion.div>
          )}

          {isThinking && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="flex gap-1 p-4 bg-zinc-900/30 rounded-2xl border border-white/5">
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs text-center">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="relative pb-8">
          <div className="flex flex-col gap-6">
            {/* Text Input Area */}
            <div className="flex items-center gap-2 bg-zinc-900/50 border border-white/5 rounded-2xl p-2 focus-within:border-indigo-500/50 transition-all">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendMessage(messageInput);
                }}
                placeholder="Luna ට පණිවිඩයක් යවන්න..."
                className="flex-1 bg-transparent border-none outline-none px-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
              />
              <button
                onClick={() => handleSendMessage(messageInput)}
                disabled={!messageInput.trim() || isThinking}
                className="p-2 bg-indigo-500 text-black rounded-xl hover:bg-indigo-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-8">
              <button 
                onClick={() => {
                  setMessages([]);
                  window.speechSynthesis.cancel();
                }}
                className="p-3 bg-zinc-900 border border-white/5 rounded-full text-zinc-500 hover:text-white transition-colors"
                title="Clear Chat"
              >
                <RefreshCw className="w-5 h-5" />
              </button>

              <div className="relative">
                <AnimatePresence>
                  {isListening && (
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1.5, opacity: 0.2 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="absolute inset-0 bg-indigo-500 rounded-full blur-xl"
                    />
                  )}
                </AnimatePresence>
                
                <button
                  onClick={toggleListening}
                  disabled={isThinking}
                  className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl ${
                    isListening 
                      ? 'bg-indigo-500 text-black scale-110 shadow-indigo-500/20' 
                      : 'bg-white text-black hover:scale-105'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isListening ? <Mic className="w-8 h-8" /> : <MicOff className="w-8 h-8 opacity-40" />}
                </button>
              </div>

              <button 
                onClick={() => setIsMuted(!isMuted)}
                className={`p-3 bg-zinc-900 border border-white/5 rounded-full transition-colors ${isMuted ? 'text-red-400' : 'text-zinc-500 hover:text-white'}`}
                title={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>
          </div>
          
          <div className="mt-6 text-center">
            <p className="text-[10px] text-zinc-600 font-mono uppercase tracking-[0.2em]">
              {isListening ? "අහගෙන ඉන්නවා..." : isThinking ? "විශ්ලේෂණය කරමින්..." : "සූදානම්"}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
