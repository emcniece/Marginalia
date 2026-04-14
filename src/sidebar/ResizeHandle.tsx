import React, { useState } from 'react'

interface ResizeHandleProps {
  position: 'left' | 'right' | 'bottom'
  onResize: (newWidth?: number, newHeight?: number) => void
}

export default function ResizeHandle({ position, onResize }: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false)

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)

    const startX = e.clientX
    const startY = e.clientY
    const startWidth = (e.currentTarget as HTMLElement).parentElement?.clientWidth || 350
    const startHeight = (e.currentTarget as HTMLElement).parentElement?.clientHeight || 300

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

      // Update parent element size
      const parent = (e.currentTarget as HTMLElement).parentElement
      if (parent) {
        if (position !== 'bottom') {
          parent.style.width = newWidth + 'px'
        } else {
          parent.style.height = newHeight + 'px'
        }
      }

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

  const isVertical = position === 'left' || position === 'right'

  return (
    <div
      onMouseDown={handleMouseDown}
      style={{
        ...styles.handle,
        ...(isVertical ? styles.verticalHandle : styles.horizontalHandle),
        ...(isDragging ? styles.dragging : {}),
      }}
      title={isVertical ? 'Drag to resize width' : 'Drag to resize height'}
    />
  )
}

const styles: Record<string, React.CSSProperties> = {
  handle: {
    position: 'absolute',
    backgroundColor: 'transparent',
    zIndex: 10000,
    userSelect: 'none',
  },
  verticalHandle: {
    top: 0,
    right: -4,
    width: 8,
    height: '100%',
    cursor: 'col-resize',
  },
  horizontalHandle: {
    bottom: -4,
    left: 0,
    width: '100%',
    height: 8,
    cursor: 'row-resize',
  },
  dragging: {
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
  },
}
