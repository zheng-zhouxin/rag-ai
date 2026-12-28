import * as React from 'react'

/** 移动端断点（px），与 Tailwind 的 md 断点保持一致 */
const MOBILE_BREAKPOINT = 768

/** 判断当前视口是否属于移动端尺寸，窗口尺寸变化时自动更新 */
export function useIsMobile() {
    // 初始值同步计算，避免首帧先按桌面端渲染再跳变成移动端布局
    const [isMobile, setIsMobile] = React.useState(() => (typeof window === 'undefined' ? false : window.innerWidth < MOBILE_BREAKPOINT))

    React.useEffect(() => {
        const mediaQuery = window.matchMedia?.(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
        // 统一以内部宽度判断，不依赖媒体查询本身是否可用
        const updateIsMobile = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)

        // 订阅前先同步一次，修正首帧与服务端渲染之间的偏差
        updateIsMobile()

        // 优先用媒体查询监听，环境不支持时退化为 resize 事件
        if (mediaQuery) {
            mediaQuery.addEventListener('change', updateIsMobile)
            return () => mediaQuery.removeEventListener('change', updateIsMobile)
        }

        window.addEventListener('resize', updateIsMobile)
        return () => window.removeEventListener('resize', updateIsMobile)
    }, [])

    return isMobile
}
