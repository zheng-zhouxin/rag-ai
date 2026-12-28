import { useEffect, useRef } from 'react'

import { cn } from '../../lib/utils'

/**
 * 单个粒子：记录位置、尺寸、速度与透明度，并自带更新与绘制能力，
 * 由 World 里的动画循环逐帧调用。
 */
interface Particle {
    x: number
    y: number
    size: number
    speedX: number
    speedY: number
    opacity: number
    update: () => void
    draw: (ctx: CanvasRenderingContext2D) => void
}

/**
 * World 的入参：阴阳属性决定容器底色与粒子颜色，
 * 登录页左右各挂一个实例，形成一暗一明的两域。
 */
interface WorldProps {
    yi?: 'yin' | 'yang'
}

/**
 * 粒子背景层：铺满半屏的 canvas，鼠标移动时在光标处迸出光尘并逐渐消散。
 */
export function World({ yi }: WorldProps) {
    // 阴阳两侧共用同一套逻辑，仅底色与粒子配色互为反色。
    const dustColor = yi === 'yang' ? '255, 255, 255' : '24, 24, 27'
    const className = yi === 'yang' ? 'bg-zinc-900 left-0' : 'bg-muted right-0 -z-[1]'
    const canvasContainerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!canvasContainerRef.current) return

        // canvas 由脚本动态创建后挂到容器上，卸载时再一并移除，避免额外占位元素。
        const canvasContainer = canvasContainerRef.current
        const canvas = document.createElement('canvas')
        canvasContainer.appendChild(canvas)
        const ctx = canvas.getContext('2d')

        if (!ctx) return

        // 画布尺寸跟随容器的实际像素，resize 时同步刷新以免拉伸变形。
        canvas.width = canvasContainer.clientWidth
        canvas.height = canvasContainer.clientHeight

        let particlesArray: Particle[] = []
        let animationFrameId = 0

        const mouse = {
            x: undefined as number | undefined,
            y: undefined as number | undefined,
        }

        // 容器相对视口的偏移只在挂载时取一次，用于把鼠标坐标换算成容器内坐标。
        const containerRect = canvasContainer.getBoundingClientRect()

        // 鼠标每移动一次就补充若干粒子，让光尘从光标位置向外扩散。
        const moveHandler = (event: MouseEvent) => {
            mouse.x = event.x - containerRect.left
            mouse.y = event.y

            for (let i = 0; i < 5; i++) {
                particlesArray.push(new ParticleClass())
            }
        }

        // 与 Docs 原实现保持一致，粒子类依赖当前画布的鼠标位置与颜色。
        // eslint-disable-next-line react-hooks/unsupported-syntax
        class ParticleClass implements Particle {
            x: number
            y: number
            size: number
            speedX: number
            speedY: number
            opacity: number

            constructor() {
                this.x = mouse.x ?? 0
                this.y = mouse.y ?? 0
                this.size = Math.random() * 10 + 1
                this.speedX = Math.random() * 3 - 1.5
                this.speedY = Math.random() * 3 - 1.5
                this.opacity = 1
            }

            update() {
                this.x += this.speedX
                this.y += this.speedY
                this.size *= 0.98
                this.opacity -= 0.02
            }

            draw(context: CanvasRenderingContext2D) {
                context.strokeStyle = `rgba(${dustColor}, ${this.opacity})`
                context.lineWidth = 2
                context.beginPath()
                context.moveTo(this.x, this.y)
                context.lineTo(this.x - this.speedX * 10, this.y - this.speedY * 10)
                context.stroke()
            }
        }

        // 每帧更新粒子并剔除尺寸或透明度衰减到 0 的粒子，避免数组无限增长。
        const handleParticles = () => {
            particlesArray = particlesArray.filter(particle => {
                particle.update()
                particle.draw(ctx)
                return particle.size > 0.2 && particle.opacity > 0
            })
        }

        // 动画循环：清屏 -> 重绘全部粒子 -> 申请下一帧。
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height)
            handleParticles()
            animationFrameId = requestAnimationFrame(animate)
        }

        const resizeHandler = () => {
            canvas.width = canvasContainer.clientWidth
            canvas.height = canvasContainer.clientHeight
        }

        window.addEventListener('mousemove', moveHandler)
        window.addEventListener('resize', resizeHandler)

        animate()

        // 清理：取消未执行的帧、解绑全局监听并移除动态创建的 canvas。
        return () => {
            cancelAnimationFrame(animationFrameId)
            window.removeEventListener('mousemove', moveHandler)
            window.removeEventListener('resize', resizeHandler)
            canvasContainer.removeChild(canvas)
        }
    }, [dustColor])

    return <div ref={canvasContainerRef} className={cn('absolute w-1/2 h-screen', className)} />
}
