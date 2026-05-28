import { useRef, useState, useCallback, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ImagePlus, Download, Share2, Plus, Trash2, Palette, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

// ─── Types ────────────────────────────────────────────────────

interface Caption {
  id: string
  label: string
  text: string
  x: number
  y: number
  maxWidth: number
  fontSize: number
  align: CanvasTextAlign
}

interface Hitbox {
  id: string
  left: number
  top: number
  width: number
  height: number
}

interface MemeTemplate {
  id: string
  name: string
  src: string
}

const TEMPLATES: MemeTemplate[] = [
  { id: "mochi1", name: "Mochi 1", src: "/images/mochi1.png" },
  { id: "mochi2", name: "Mochi 2", src: "/images/mochi2.png" },
  { id: "mochi3", name: "Mochi 3", src: "/images/mochi3.png" },
  { id: "mochi4", name: "Mochi 4", src: "/images/mochi4.png" },
  { id: "mochi5", name: "Mochi 5", src: "/images/mochi5.png" },
  { id: "mochi6", name: "Mochi 6", src: "/images/mochi6.png" },
]

let captionCounter = 100

function buildCaption(index: number): Caption {
  return {
    id: `cap-${captionCounter++}`,
    label: `Caption ${index}`,
    text: "NEW CAPTION",
    x: 540,
    y: 540,
    maxWidth: 860,
    fontSize: 64,
    align: "center",
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  if (words.length === 0) return [""]
  const lines: string[] = []
  let current = words[0]!
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`
    if (ctx.measureText(test).width <= maxWidth) {
      current = test
    } else {
      lines.push(current)
      current = words[i]!
    }
  }
  lines.push(current)
  return lines
}

// ─── Canvas renderer ──────────────────────────────────────────

function renderMeme(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  captions: Caption[],
  activeCaptionId: string | null,
  accentColor: string
): Hitbox[] {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(image, 0, 0, W, H)

  const hitboxes: Hitbox[] = []

  for (const cap of captions) {
    const content = cap.text.trim()
    if (!content) continue

    ctx.font = `700 ${cap.fontSize}px "Bebas Neue", "Impact", sans-serif`
    ctx.textAlign = cap.align
    ctx.lineJoin = "round"
    ctx.lineWidth = Math.max(6, cap.fontSize * 0.12)
    ctx.strokeStyle = "rgba(16, 10, 7, 0.92)"

    const lines = wrapText(ctx, content.toUpperCase(), cap.maxWidth)
    const lineHeight = cap.fontSize * 1.04
    const totalHeight = lineHeight * (lines.length - 1)
    let currentY = cap.y - totalHeight / 2

    ctx.fillStyle = accentColor

    const measuredWidths = lines.map((l) => ctx.measureText(l).width)
    const widestLine = Math.min(cap.maxWidth, Math.max(...measuredWidths))

    for (const line of lines) {
      ctx.strokeText(line, cap.x, currentY, cap.maxWidth)
      ctx.fillText(line, cap.x, currentY, cap.maxWidth)
      currentY += lineHeight
    }

    const left = cap.align === "center" ? cap.x - widestLine / 2 : cap.x
    const top = cap.y - cap.fontSize * 0.9 - totalHeight / 2
    const height = cap.fontSize + totalHeight + lineHeight * 0.35

    hitboxes.push({
      id: cap.id,
      left: left - 16,
      top: top - 12,
      width: widestLine + 32,
      height: height + 20,
    })

    if (cap.id === activeCaptionId) {
      ctx.strokeStyle = accentColor
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.strokeRect(left - 16, top - 12, widestLine + 32, height + 20)
      ctx.setLineDash([])
    }
  }

  return hitboxes
}

// ─── Template Card ────────────────────────────────────────────

function TemplateCard({
  template,
  selected,
  onClick,
  index,
}: {
  template: MemeTemplate
  selected: boolean
  onClick: () => void
  index: number
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3 }}
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`relative w-full text-left rounded-2xl border-2 overflow-hidden transition-all duration-200 ${
        selected
          ? "border-primary bg-card shadow-lg shadow-primary/15"
          : "border-border bg-card/60 hover:border-muted-foreground/30"
      }`}
    >
      <div className="aspect-square overflow-hidden">
        <img
          src={template.src}
          alt={template.name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
      <div className="p-3 flex items-center justify-between">
        <span className="text-sm font-semibold">{template.name}</span>
        {selected && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 15 }}
          >
            <Badge variant="success" className="text-[10px] px-1.5 py-0">
              Active
            </Badge>
          </motion.div>
        )}
      </div>
    </motion.button>
  )
}

// ─── Caption Card ─────────────────────────────────────────────

function CaptionCard({
  caption,
  active,
  onSelect,
  onTextChange,
  onFontSizeChange,
  onRemove,
  canRemove,
}: {
  caption: Caption
  active: boolean
  onSelect: () => void
  onTextChange: (text: string) => void
  onFontSizeChange: (size: number) => void
  onRemove: () => void
  canRemove: boolean
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      onClick={onSelect}
      className={`rounded-xl border p-4 space-y-3 cursor-pointer transition-all duration-200 ${
        active
          ? "border-primary bg-primary/5 shadow-sm shadow-primary/10"
          : "border-border bg-card/40 hover:border-muted-foreground/30"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px] font-mono">
            {caption.label}
          </Badge>
          {active && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-1.5 h-1.5 rounded-full bg-primary"
            />
          )}
        </div>
        {canRemove && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] text-muted-foreground">Text</Label>
        <Input
          value={caption.text}
          onChange={(e) => onTextChange(e.target.value)}
          maxLength={140}
          className="h-9 text-sm"
          onClick={(e) => e.stopPropagation()}
          placeholder="Type your caption..."
        />
      </div>

      <div className="flex items-center gap-2">
        <Label className="text-[11px] text-muted-foreground whitespace-nowrap">Size</Label>
        <input
          type="range"
          min={24}
          max={140}
          value={caption.fontSize}
          onChange={(e) => onFontSizeChange(Number(e.target.value))}
          onClick={(e) => e.stopPropagation()}
          className="flex-1 h-1.5 rounded-full appearance-none bg-border accent-primary cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-sm"
        />
        <span className="text-xs font-mono text-muted-foreground w-8 text-right">{caption.fontSize}</span>
      </div>
    </motion.div>
  )
}

// ─── Main App ─────────────────────────────────────────────────

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map())

  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
  const [captions, setCaptions] = useState<Caption[]>([])
  const [activeCaptionId, setActiveCaptionId] = useState<string | null>(null)
  const [accentColor, setAccentColor] = useState("#ffffff")
  const [hitboxes, setHitboxes] = useState<Hitbox[]>([])
  const [dragState, setDragState] = useState<{
    captionId: string
    startX: number
    startY: number
    startClientX: number
    startClientY: number
  } | null>(null)
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null)

  const selectedTemplateInfo = TEMPLATES.find((t) => t.id === selectedTemplate)

  // ─── Load template image ────────────────────────────────────

  useEffect(() => {
    if (!selectedTemplate) {
      setLoadedImage(null)
      return
    }

    const src = TEMPLATES.find((t) => t.id === selectedTemplate)!.src
    let img = imageCache.current.get(src)

    if (!img) {
      img = new Image()
      img.src = src
      imageCache.current.set(src, img)
    }

    if (img.complete && img.naturalWidth > 0) {
      setLoadedImage(img)
    } else {
      img.onload = () => setLoadedImage(img!)
    }
  }, [selectedTemplate])

  // ─── Render canvas ──────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !loadedImage) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const hb = renderMeme(ctx, loadedImage, captions, activeCaptionId, accentColor)
    setHitboxes(hb)
  }, [loadedImage, captions, activeCaptionId, accentColor])

  const canvasWidth = 1080
  const canvasHeight = 1080

  // ─── Template selection ─────────────────────────────────────

  const handleSelectTemplate = useCallback((id: string) => {
    setSelectedTemplate(id)
    const initialCap = buildCaption(1)
    setCaptions([initialCap])
    setActiveCaptionId(initialCap.id)
    setDragState(null)
  }, [])

  // ─── Caption mutations ─────────────────────────────────────

  const updateCaption = useCallback((id: string, patch: Partial<Caption>) => {
    setCaptions((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }, [])

  const addCaption = useCallback(() => {
    setCaptions((prev) => {
      const next = buildCaption(prev.length + 1)
      setActiveCaptionId(next.id)
      return [...prev, next]
    })
  }, [])

  const removeCaption = useCallback((id: string) => {
    setCaptions((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((c) => c.id !== id)
      setActiveCaptionId((curr) => (curr === id ? next[0]?.id ?? null : curr))
      return next
    })
  }, [])

  // ─── Drag with hitbox overlay ──────────────────────────────

  const handleHitboxPointerDown = useCallback(
    (e: React.PointerEvent, captionId: string) => {
      e.preventDefault()
      const cap = captions.find((c) => c.id === captionId)
      if (!cap) return

      setActiveCaptionId(captionId)
      setDragState({
        captionId,
        startX: cap.x,
        startY: cap.y,
        startClientX: e.clientX,
        startClientY: e.clientY,
      })
    },
    [captions]
  )

  useEffect(() => {
    if (!dragState) return

    const handlePointerMove = (e: PointerEvent) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const scaleX = canvasWidth / rect.width
      const scaleY = canvasHeight / rect.height
      const dx = (e.clientX - dragState.startClientX) * scaleX
      const dy = (e.clientY - dragState.startClientY) * scaleY

      updateCaption(dragState.captionId, {
        x: Math.max(40, Math.min(1040, dragState.startX + dx)),
        y: Math.max(60, Math.min(1020, dragState.startY + dy)),
      })
    }

    const handlePointerUp = () => setDragState(null)

    window.addEventListener("pointermove", handlePointerMove)
    window.addEventListener("pointerup", handlePointerUp)
    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      window.removeEventListener("pointerup", handlePointerUp)
    }
  }, [dragState, updateCaption])

  // ─── Download & Share ──────────────────────────────────────

  const handleDownload = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement("a")
    link.href = canvas.toDataURL("image/png")
    link.download = `${selectedTemplateInfo?.name ?? "meme"}.png`
    link.click()
  }, [selectedTemplateInfo])

  const handleShare = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!("share" in navigator) || !("canShare" in navigator)) {
      handleDownload()
      return
    }
    canvas.toBlob(async (blob) => {
      if (!blob) {
        handleDownload()
        return
      }
      const file = new File([blob], `${selectedTemplateInfo?.name ?? "meme"}.png`, { type: "image/png" })
      if (!navigator.canShare({ files: [file] })) {
        handleDownload()
        return
      }
      try {
        await navigator.share({ title: "Meme", files: [file] })
      } catch {
        handleDownload()
      }
    })
  }, [selectedTemplateInfo, handleDownload])

  // ─── Render ─────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-grid">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="border-b border-border/50 bg-card/60 backdrop-blur-xl sticky top-0 z-50"
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              initial={{ rotate: -10 }}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 200 }}
            >
              <Sparkles className="h-6 w-6 text-primary" />
            </motion.div>
            <h1 className="text-xl font-bold">
              <span className="text-gradient">Gen MEME</span> Generator
            </h1>
          </div>
          <Badge variant="outline" className="text-[10px]">
            6 Templates
          </Badge>
        </div>
      </motion.header>

      <div className="max-w-7xl mx-auto p-6">
        {/* Empty state */}
        {!selectedTemplate && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center py-24"
          >
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-6"
            >
              <ImagePlus className="h-10 w-10 text-primary" />
            </motion.div>
            <h2 className="text-2xl font-bold mb-2">Pick a template to start</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Select a meme template from the gallery, add your captions, then download or share.
            </p>
          </motion.div>
        )}

        {/* Template gallery */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Templates</h2>
            <Badge variant="secondary">{TEMPLATES.length} available</Badge>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {TEMPLATES.map((t, i) => (
              <TemplateCard
                key={t.id}
                template={t}
                selected={t.id === selectedTemplate}
                onClick={() => handleSelectTemplate(t.id)}
                index={i}
              />
            ))}
          </div>
        </div>

        {/* Editor */}
        <AnimatePresence>
          {selectedTemplate && selectedTemplateInfo && (
            <motion.div
              key={selectedTemplate}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6"
            >
              {/* Preview column */}
              <div className="order-1 lg:order-1">
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">Preview</CardTitle>
                      <Badge variant="secondary" className="text-[10px]">
                        {dragState ? "Dragging..." : "Live canvas"}
                      </Badge>
                    </div>
                    <CardDescription>
                      {dragState
                        ? "Release to place the caption."
                        : "Click & drag captions on the canvas to reposition."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-2xl bg-card/60 border border-border/50 p-2 overflow-hidden">
                      <div className="relative" style={{ aspectRatio: "1/1" }}>
                        <canvas
                          ref={canvasRef}
                          width={canvasWidth}
                          height={canvasHeight}
                          className="w-full h-full rounded-xl"
                          style={{ display: "block" }}
                        />
                        {/* Hitbox overlay for drag */}
                        <div className="absolute inset-0" style={{ pointerEvents: dragState ? "none" : "auto" }}>
                          {hitboxes.map((hb) => {
                            const pct = (v: number, dim: number) => (v / dim) * 100
                            return (
                              <div
                                key={hb.id}
                                className="absolute cursor-grab active:cursor-grabbing"
                                style={{
                                  left: `${pct(hb.left, canvasWidth)}%`,
                                  top: `${pct(hb.top, canvasHeight)}%`,
                                  width: `${pct(hb.width, canvasWidth)}%`,
                                  height: `${pct(hb.height, canvasHeight)}%`,
                                  touchAction: "none",
                                }}
                                onPointerDown={(e) => handleHitboxPointerDown(e, hb.id)}
                              />
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Caption editor column */}
              <div className="order-2 lg:order-2 space-y-4">
                <Card className="sticky top-24">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">Caption Editor</CardTitle>
                      <Badge variant="outline" className="text-[10px]">
                        {captions.length}
                      </Badge>
                    </div>
                    <CardDescription>
                      Add text, adjust size, and place them on the canvas.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <AnimatePresence mode="popLayout">
                      {captions.map((cap) => (
                        <CaptionCard
                          key={cap.id}
                          caption={cap}
                          active={cap.id === activeCaptionId}
                          onSelect={() => setActiveCaptionId(cap.id)}
                          onTextChange={(text) => updateCaption(cap.id, { text })}
                          onFontSizeChange={(fontSize) => updateCaption(cap.id, { fontSize })}
                          onRemove={() => removeCaption(cap.id)}
                          canRemove={captions.length > 1}
                        />
                      ))}
                    </AnimatePresence>

                    <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={addCaption}>
                      <Plus className="h-3.5 w-3.5" />
                      Add caption
                    </Button>

                    <div className="pt-2 space-y-2">
                      <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-xs text-muted-foreground">Accent Color</Label>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={accentColor}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="h-10 w-16 rounded-xl border border-input bg-background cursor-pointer p-1"
                        />
                        <span className="text-xs font-mono text-muted-foreground">{accentColor}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <Button onClick={handleDownload} className="gap-2">
                        <Download className="h-4 w-4" />
                        Download
                      </Button>
                      <Button variant="secondary" onClick={handleShare} className="gap-2">
                        <Share2 className="h-4 w-4" />
                        Share
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
