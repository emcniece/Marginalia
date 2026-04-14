import React, { useState } from 'react'

interface ResizeHandleProps {
  position: 'left' | 'right' | 'bottom'
  currentWidth?: number
  currentHeight?: number
  onResize: (newWidth?: number, newHeight?: number) => void
}

export default function ResizeHandle({ position, currentWidth = 350, currentHeight = 300, onResize }: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false)

  const handleMouseDown = (e: React.MouseEvent) => {
    console.log('ResizeHandle: mousedown detected')
    e.preventDefault()
    setIsDragging(true)

    const startX = e.clientX
    const startY = e.clientY
    const startWidth = currentWidth
    const startHeight = currentHeight

    const handleMouseMove = (moveEvent: MouseEvent) => {
      let newWidth = startWidth
      let newHeight = startHeight

      if (position === 'left') {
        newWidth = startWidth + moveEvent.clientX - startX
      } else if (position === 'right') {
        newWidth = startWidth - (moveEvent.clientX - startX)
      } else if (position === 'bottom') {
        newHeight = startHeight - (moveEvent.clientY - startY)
      }

      // Enforce minimum size
      newWidth = Math.max(250, newWidth)
      newHeight = Math.max(200, newHeight)

      console.log('ResizeHandle: mousemove delta - newWidth:', newWidth, 'newHeight:', newHeight)
      onResize(newWidth !== startWidth ? newWidth : undefined, newHeight !== startHeight ? newHeight : undefined)
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const getHandleStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      position: 'absolute',
      backgroundColor: 'transparent',
      zIndex: 10000,
      userSelect: 'none',
    }

    if (position === 'left') {
      return {
        ...baseStyle,
        top: 0,
        right: -4,
        width: 8,
        height: '100%',
        cursor: 'col-resize',
      }
    } else if (position === 'right') {
      return {
        ...baseStyle,
        top: 0,
        left: -4,
        width: 8,
        height: '100%',
        cursor: 'col-resize',
      }
    } else {
      // bottom - handle at top edge
      return {
        ...baseStyle,
        top: -4,
        left: 0,
        width: '100%',
        height: 8,
        cursor: 'row-resize',
      }
    }
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      style={{
        ...getHandleStyle(),
        ...(isDragging ? { backgroundColor: 'rgba(26, 115, 232, 0.1)' } : {}),
      }}
      title={position === 'bottom' ? 'Drag to resize height' : 'Drag to resize width'}
    />
  )
}
