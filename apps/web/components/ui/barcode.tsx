'use client'

import { useEffect, useRef } from 'react'

interface BarcodeProps {
  value: string
  className?: string
}

export default function Barcode({ value, className = '' }: BarcodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvasRef.current || !value) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Simple barcode generation using Code 128-like pattern
    // This is a basic implementation - in production use a proper barcode library
    const barWidth = 2
    const barHeight = 50
    const padding = 10
    
    // Generate alternating bars pattern based on value
    const bars: boolean[] = []
    let checksum = 0
    
    // Add start pattern
    bars.push(true, true, false, true, false, true, true, false)
    
    // Convert each character to pattern
    for (let i = 0; i < value.length; i++) {
      const charCode = value.charCodeAt(i)
      checksum += charCode
      
      // Simple pattern based on character code
      const pattern = charCode % 8
      for (let j = 0; j < 6; j++) {
        bars.push((pattern & (1 << j)) !== 0)
      }
    }
    
    // Add end pattern
    bars.push(true, false, true, true, false, true, true)
    
    // Calculate canvas dimensions
    const totalWidth = bars.length * barWidth + padding * 2
    const totalHeight = barHeight + padding * 2 + 20 // Extra space for text
    
    canvas.width = totalWidth
    canvas.height = totalHeight
    
    // Clear canvas
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, totalWidth, totalHeight)
    
    // Draw bars
    ctx.fillStyle = 'black'
    bars.forEach((isBlack, index) => {
      if (isBlack) {
        ctx.fillRect(
          padding + index * barWidth,
          padding,
          barWidth,
          barHeight
        )
      }
    })
    
    // Draw text
    ctx.font = '12px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'black'
    ctx.fillText(
      value,
      totalWidth / 2,
      barHeight + padding + 15
    )
  }, [value])

  if (!value) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 rounded ${className}`}>
        <span className="text-gray-400 text-xs">No SKU</span>
      </div>
    )
  }

  return (
    <canvas
      ref={canvasRef}
      className={`border rounded bg-white ${className}`}
    />
  )
}