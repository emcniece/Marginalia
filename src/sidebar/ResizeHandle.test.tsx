import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import ResizeHandle from './ResizeHandle'

describe('ResizeHandle', () => {
  it('renders without error for left position', () => {
    const { container } = render(<ResizeHandle position="left" onResize={vi.fn()} />)
    expect(container.querySelector('div')).toBeInTheDocument()
  })

  it('renders without error for right position', () => {
    const { container } = render(<ResizeHandle position="right" onResize={vi.fn()} />)
    expect(container.querySelector('div')).toBeInTheDocument()
  })

  it('renders without error for bottom position', () => {
    const { container } = render(<ResizeHandle position="bottom" onResize={vi.fn()} />)
    expect(container.querySelector('div')).toBeInTheDocument()
  })

  it('sets title to "Drag to resize width" for left position', () => {
    const { container } = render(<ResizeHandle position="left" onResize={vi.fn()} />)
    const handle = container.querySelector('div')
    expect(handle).toHaveAttribute('title', 'Drag to resize width')
  })

  it('sets title to "Drag to resize width" for right position', () => {
    const { container } = render(<ResizeHandle position="right" onResize={vi.fn()} />)
    const handle = container.querySelector('div')
    expect(handle).toHaveAttribute('title', 'Drag to resize width')
  })

  it('sets title to "Drag to resize height" for bottom position', () => {
    const { container } = render(<ResizeHandle position="bottom" onResize={vi.fn()} />)
    const handle = container.querySelector('div')
    expect(handle).toHaveAttribute('title', 'Drag to resize height')
  })

  it('applies correct cursor style for left/right positions', () => {
    const { container: leftContainer } = render(<ResizeHandle position="left" onResize={vi.fn()} />)
    const leftHandle = leftContainer.querySelector('div') as HTMLElement
    expect(leftHandle.style.cursor).toBe('col-resize')

    const { container: rightContainer } = render(<ResizeHandle position="right" onResize={vi.fn()} />)
    const rightHandle = rightContainer.querySelector('div') as HTMLElement
    expect(rightHandle.style.cursor).toBe('col-resize')
  })

  it('applies correct cursor style for bottom position', () => {
    const { container } = render(<ResizeHandle position="bottom" onResize={vi.fn()} />)
    const handle = container.querySelector('div') as HTMLElement
    expect(handle.style.cursor).toBe('row-resize')
  })

  it('attaches mouse event listeners on mousedown', () => {
    const onResize = vi.fn()
    const { container } = render(
      <ResizeHandle position="left" currentWidth={350} onResize={onResize} />
    )
    const handle = container.querySelector('div') as HTMLElement

    const addEventListenerSpy = vi.spyOn(document, 'addEventListener')

    // Simulate mousedown
    const mouseDownEvent = new MouseEvent('mousedown', { clientX: 100, clientY: 0, bubbles: true })
    vi.spyOn(mouseDownEvent, 'preventDefault')
    handle.dispatchEvent(mouseDownEvent)

    // Should have added mousemove and mouseup listeners
    expect(addEventListenerSpy).toHaveBeenCalledWith('mousemove', expect.any(Function))
    expect(addEventListenerSpy).toHaveBeenCalledWith('mouseup', expect.any(Function))

    addEventListenerSpy.mockRestore()
  })

  it('prevents default on mousedown', () => {
    const onResize = vi.fn()
    const { container } = render(
      <ResizeHandle position="left" onResize={onResize} />
    )
    const handle = container.querySelector('div') as HTMLElement

    const event = new MouseEvent('mousedown', { clientX: 100, clientY: 0, bubbles: true })
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
    handle.dispatchEvent(event)

    expect(preventDefaultSpy).toHaveBeenCalled()
  })

  it('renders with correct z-index', () => {
    const { container } = render(
      <ResizeHandle position="left" onResize={vi.fn()} />
    )
    const handle = container.querySelector('div') as HTMLElement

    expect(handle.style.zIndex).toBe('10000')
  })

  it('has correct userSelect style', () => {
    const { container } = render(
      <ResizeHandle position="left" onResize={vi.fn()} />
    )
    const handle = container.querySelector('div') as HTMLElement

    expect(handle.style.userSelect).toBe('none')
  })
})
