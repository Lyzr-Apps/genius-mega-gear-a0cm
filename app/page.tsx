'use client'

import { useState, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Loader2, Send, RefreshCw, Sparkles, Sun, Moon, Sunrise, Smile, Zap, Coffee, Hand, Bot, CheckCircle2 } from 'lucide-react'

// --- Constants ---
const GREETING_AGENT_ID = '6996f883aa4558043c21d630'

// --- Types ---
interface GreetingResponse {
  greeting: string
  tone: string
}

interface GreetingHistoryItem {
  greeting: string
  tone: string
  name: string
  mood: string | null
  timeOfDay: string | null
  timestamp: string
}

// --- Theme ---
const THEME_VARS: React.CSSProperties = {
  '--background': '30 40% 98%',
  '--foreground': '20 40% 10%',
  '--card': '30 40% 96%',
  '--card-foreground': '20 40% 10%',
  '--primary': '24 95% 53%',
  '--primary-foreground': '30 40% 98%',
  '--secondary': '30 35% 92%',
  '--secondary-foreground': '20 40% 15%',
  '--muted': '30 30% 90%',
  '--muted-foreground': '20 25% 45%',
  '--accent': '12 80% 50%',
  '--accent-foreground': '30 40% 98%',
  '--border': '30 35% 88%',
  '--input': '30 30% 80%',
  '--ring': '24 95% 53%',
  '--destructive': '0 84% 60%',
} as React.CSSProperties

// --- Sample Data ---
const SAMPLE_GREETINGS: GreetingHistoryItem[] = [
  {
    greeting: 'Good morning, Sarah! May your day be as bright as your smile and as wonderful as your spirit!',
    tone: 'warm',
    name: 'Sarah',
    mood: 'Happy',
    timeOfDay: 'Morning',
    timestamp: '9:15 AM',
  },
  {
    greeting: 'Hey Alex, take it easy today. Even small steps count -- you are doing great just by showing up!',
    tone: 'encouraging',
    name: 'Alex',
    mood: 'Tired',
    timeOfDay: 'Afternoon',
    timestamp: '2:30 PM',
  },
  {
    greeting: 'What an exciting evening ahead, Jordan! Your energy is absolutely contagious -- let the good times roll!',
    tone: 'enthusiastic',
    name: 'Jordan',
    mood: 'Excited',
    timeOfDay: 'Evening',
    timestamp: '6:45 PM',
  },
]

// --- Markdown renderer ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// --- Helper: parse agent response ---
function parseGreetingResponse(result: Record<string, unknown> | undefined): GreetingResponse {
  if (!result) {
    return { greeting: 'Hello!', tone: 'warm' }
  }

  const rawResult = (result as Record<string, unknown>)?.result
  let parsed: GreetingResponse

  if (typeof rawResult === 'string') {
    try {
      parsed = JSON.parse(rawResult)
    } catch {
      parsed = { greeting: rawResult, tone: 'warm' }
    }
  } else if (rawResult && typeof rawResult === 'object') {
    const obj = rawResult as Record<string, unknown>
    parsed = {
      greeting: (obj?.greeting as string) ?? '',
      tone: (obj?.tone as string) ?? 'warm',
    }
  } else {
    const msg = (result as Record<string, unknown>)?.message
    parsed = {
      greeting: typeof msg === 'string' ? msg : 'Hello!',
      tone: 'warm',
    }
  }

  if (!parsed.greeting) {
    parsed.greeting = 'Hello!'
  }
  if (!parsed.tone) {
    parsed.tone = 'warm'
  }

  return parsed
}

// --- Pill Button Component ---
function PillButton({
  label,
  icon,
  selected,
  onClick,
}: {
  label: string
  icon: React.ReactNode
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border ${selected ? 'bg-primary text-primary-foreground border-primary shadow-md shadow-orange-500/20' : 'bg-card text-muted-foreground border-border hover:border-primary/40 hover:bg-secondary'}`}
    >
      {icon}
      {label}
    </button>
  )
}

// --- Greeting Display Card ---
function GreetingDisplayCard({
  greeting,
  tone,
  visible,
}: {
  greeting: string
  tone: string
  visible: boolean
}) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (visible) {
      const timeout = setTimeout(() => setShow(true), 50)
      return () => clearTimeout(timeout)
    } else {
      setShow(false)
    }
  }, [visible])

  if (!visible) return null

  return (
    <div className={`transition-all duration-500 ${show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
      <Card className="relative overflow-hidden bg-white/10 backdrop-blur-lg border border-white/20 shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-br from-orange-50/50 via-amber-50/30 to-rose-50/50 pointer-events-none" />
        <CardContent className="relative p-8">
          <div className="flex items-start gap-3 mb-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xl font-medium leading-relaxed text-foreground tracking-tight">
                {greeting.includes('**') || greeting.includes('#') || greeting.includes('\n')
                  ? renderMarkdown(greeting)
                  : greeting}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-border/50">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Tone:</span>
              <Badge variant="secondary" className="capitalize text-xs font-medium">
                {tone}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
              <span>Generated by Greeting Agent</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// --- History Item ---
function HistoryItem({ item }: { item: GreetingHistoryItem }) {
  return (
    <div className="p-4 rounded-xl bg-card/60 border border-border/50 backdrop-blur-sm">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-medium text-foreground">{item.name}</span>
        {item.mood && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{item.mood}</Badge>
        )}
        {item.timeOfDay && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{item.timeOfDay}</Badge>
        )}
        <span className="text-[10px] text-muted-foreground ml-auto">{item.timestamp}</span>
      </div>
      <p className="text-sm text-foreground/80 leading-relaxed">{item.greeting}</p>
      <div className="mt-2">
        <Badge variant="secondary" className="capitalize text-[10px]">{item.tone}</Badge>
      </div>
    </div>
  )
}

// --- Agent Info ---
function AgentInfoSection({ activeAgentId, loading }: { activeAgentId: string | null; loading: boolean }) {
  const isActive = loading && activeAgentId === GREETING_AGENT_ID

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isActive ? 'bg-primary/20' : 'bg-muted'}`}>
            <Bot className={`h-4 w-4 ${isActive ? 'text-primary animate-pulse' : 'text-muted-foreground'}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">Greeting Agent</span>
              <div className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
            </div>
            <p className="text-xs text-muted-foreground">Generates personalized greetings based on name, mood, and time of day</p>
          </div>
          <Badge variant={isActive ? 'default' : 'secondary'} className="text-[10px]">
            {isActive ? 'Active' : 'Ready'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  // State
  const [name, setName] = useState('')
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [greetingResult, setGreetingResult] = useState<GreetingResponse | null>(null)
  const [history, setHistory] = useState<GreetingHistoryItem[]>([])
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Agent activity monitoring
  const agentActivity = useLyzrAgentEvents(sessionId)

  // Moods
  const moods = [
    { label: 'Happy', icon: <Smile className="h-4 w-4" /> },
    { label: 'Tired', icon: <Coffee className="h-4 w-4" /> },
    { label: 'Excited', icon: <Zap className="h-4 w-4" /> },
  ]

  // Time of day
  const timesOfDay = [
    { label: 'Morning', icon: <Sunrise className="h-4 w-4" /> },
    { label: 'Afternoon', icon: <Sun className="h-4 w-4" /> },
    { label: 'Evening', icon: <Moon className="h-4 w-4" /> },
  ]

  // Build message for agent
  const buildMessage = (inputName: string, mood: string | null, timeOfDay: string | null): string => {
    let msg = `Generate a personalized greeting for ${inputName}`
    if (mood) msg += ` who is feeling ${mood.toLowerCase()}`
    if (timeOfDay) msg += ` during the ${timeOfDay.toLowerCase()}`
    return msg
  }

  // Handle greeting generation
  const handleGreet = async () => {
    const currentName = name.trim()
    if (!currentName) {
      setError('Please enter your name first.')
      return
    }

    setLoading(true)
    setError(null)
    setGreetingResult(null)
    setActiveAgentId(GREETING_AGENT_ID)
    agentActivity.setProcessing(true)

    try {
      const message = buildMessage(currentName, selectedMood, selectedTime)
      const result = await callAIAgent(message, GREETING_AGENT_ID)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      if (result?.success) {
        const parsed = parseGreetingResponse(result?.response as unknown as Record<string, unknown>)
        setGreetingResult(parsed)

        const now = new Date()
        const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })

        setHistory(prev => [
          {
            greeting: parsed.greeting,
            tone: parsed.tone,
            name: currentName,
            mood: selectedMood,
            timeOfDay: selectedTime,
            timestamp: timeStr,
          },
          ...prev,
        ].slice(0, 10))
      } else {
        setError(result?.error ?? 'Failed to generate greeting. Please try again.')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
    }
  }

  // Handle greet again
  const handleGreetAgain = () => {
    setGreetingResult(null)
    handleGreet()
  }

  // Sample data effect
  useEffect(() => {
    if (showSampleData) {
      setName('Sarah')
      setSelectedMood('Happy')
      setSelectedTime('Morning')
      setGreetingResult({
        greeting: 'Good morning, Sarah! May your day be as bright as your smile and as wonderful as your spirit!',
        tone: 'warm',
      })
      setHistory(SAMPLE_GREETINGS)
    } else {
      setName('')
      setSelectedMood(null)
      setSelectedTime(null)
      setGreetingResult(null)
      setHistory([])
      setError(null)
    }
  }, [showSampleData])

  const displayHistory = showSampleData ? SAMPLE_GREETINGS : history

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background">
      {/* Gradient background overlay */}
      <div className="fixed inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, hsl(30 50% 97%) 0%, hsl(20 45% 95%) 35%, hsl(40 40% 96%) 70%, hsl(15 35% 97%) 100%)' }} />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="w-full border-b border-border/50 bg-card/40 backdrop-blur-md">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Hand className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground tracking-tight">GreetBot</h1>
                <p className="text-xs text-muted-foreground">AI-powered personalized greetings</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          {/* Input Section */}
          <Card className="relative overflow-hidden bg-white/10 backdrop-blur-lg border border-white/20 shadow-xl">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-50/20 via-transparent to-amber-50/20 pointer-events-none" />
            <CardHeader className="relative pb-4">
              <CardTitle className="text-lg font-semibold text-foreground">Create Your Greeting</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">Enter a name and optionally select a mood and time of day for a personalized greeting.</CardDescription>
            </CardHeader>
            <CardContent className="relative space-y-6">
              {/* Name Input */}
              <div className="space-y-2">
                <Label htmlFor="name-input" className="text-sm font-medium text-foreground">Name</Label>
                <Input
                  ref={inputRef}
                  id="name-input"
                  type="text"
                  placeholder="Enter your name..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !loading) handleGreet()
                  }}
                  disabled={loading}
                  className="bg-background/60 border-border focus:ring-primary"
                />
              </div>

              {/* Mood Selector */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Mood (optional)</Label>
                <div className="flex flex-wrap gap-2">
                  {moods.map((mood) => (
                    <PillButton
                      key={mood.label}
                      label={mood.label}
                      icon={mood.icon}
                      selected={selectedMood === mood.label}
                      onClick={() => setSelectedMood(prev => prev === mood.label ? null : mood.label)}
                    />
                  ))}
                </div>
              </div>

              {/* Time of Day Selector */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Time of Day (optional)</Label>
                <div className="flex flex-wrap gap-2">
                  {timesOfDay.map((time) => (
                    <PillButton
                      key={time.label}
                      label={time.label}
                      icon={time.icon}
                      selected={selectedTime === time.label}
                      onClick={() => setSelectedTime(prev => prev === time.label ? null : time.label)}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter className="relative pt-2">
              <Button
                onClick={handleGreet}
                disabled={loading || !name.trim()}
                className="w-full h-12 text-base font-medium bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-orange-500/20 transition-all duration-200 hover:shadow-lg hover:shadow-orange-500/30"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-5 w-5" />
                    Greet Me
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>

          {/* Error State */}
          {error && (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                  <RefreshCw className="h-4 w-4 text-destructive" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-destructive font-medium">Oops, could not generate a greeting.</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGreet}
                  disabled={loading || !name.trim()}
                  className="flex-shrink-0"
                >
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Loading State */}
          {loading && !greetingResult && (
            <Card className="bg-white/10 backdrop-blur-lg border border-white/20 shadow-md">
              <CardContent className="p-8 flex flex-col items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Sparkles className="h-6 w-6 text-primary animate-pulse" />
                </div>
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Crafting your personalized greeting...</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Greeting Result */}
          {greetingResult && !loading && (
            <>
              <GreetingDisplayCard
                greeting={greetingResult.greeting}
                tone={greetingResult.tone}
                visible={true}
              />
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  onClick={handleGreetAgain}
                  disabled={loading}
                  className="gap-2 border-border hover:bg-secondary hover:border-primary/30 transition-all duration-200"
                >
                  <RefreshCw className="h-4 w-4" />
                  Greet Again
                </Button>
              </div>
            </>
          )}

          {/* Empty State */}
          {!greetingResult && !loading && !error && (
            <Card className="bg-card/40 backdrop-blur-sm border-border/50 border-dashed">
              <CardContent className="p-8 flex flex-col items-center gap-3 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                  <Sparkles className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Your personalized greeting will appear here</p>
                  <p className="text-xs text-muted-foreground mt-1">Enter your name and click &quot;Greet Me&quot; to get started</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* History Section */}
          {displayHistory.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground">Recent Greetings</h2>
                <Badge variant="secondary" className="text-[10px]">{displayHistory.length}</Badge>
              </div>
              <div className="space-y-2">
                {displayHistory.map((item, index) => (
                  <HistoryItem key={`${item.name}-${item.timestamp}-${index}`} item={item} />
                ))}
              </div>
            </div>
          )}

          {/* Agent Info */}
          <AgentInfoSection activeAgentId={activeAgentId} loading={loading} />

          {/* Agent Activity Panel */}
          <AgentActivityPanel
            isConnected={agentActivity.isConnected}
            events={agentActivity.events}
            thinkingEvents={agentActivity.thinkingEvents}
            lastThinkingMessage={agentActivity.lastThinkingMessage}
            activeAgentId={agentActivity.activeAgentId}
            activeAgentName={agentActivity.activeAgentName}
            isProcessing={agentActivity.isProcessing}
            className="mt-4"
          />
        </main>

        {/* Footer */}
        <footer className="w-full border-t border-border/30 bg-card/20 backdrop-blur-sm">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-center">
            <p className="text-xs text-muted-foreground">Powered by Lyzr AI Agent</p>
          </div>
        </footer>
      </div>
    </div>
  )
}
