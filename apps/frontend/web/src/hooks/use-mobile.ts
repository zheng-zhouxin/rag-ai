import * as React from 'react'

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
    const [isMobile, setIsMobile] = React.useState(() => (typeof window === 'undefined' ? false : window.innerWidth < MOBILE_BREAKPOINT))

    React.useEffect(() => {
        const mediaQuery = window.matchMedia?.(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
        const updateIsMobile = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)

        updateIsMobile()

        if (mediaQuery) {
            mediaQuery.addEventListener('change', updateIsMobile)
            return () => mediaQuery.removeEventListener('change', updateIsMobile)
        }

        window.addEventListener('resize', updateIsMobile)
        return () => window.removeEventListener('resize', updateIsMobile)
    }, [])

    return isMobile
}
