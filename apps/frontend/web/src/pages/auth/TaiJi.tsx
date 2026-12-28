/**
 * 登录页中缝的太极装饰：外层容器负责定位与翻转，内层 svg 借助 keyframes 匀速旋转，
 * 让圆形图案落在左右两栏的交界处，起到“分界”的视觉作用。
 */
export function TaiJi() {
    return (
        <>
            {/* keyframes 随组件内联输出，只作用于本页 svg，不影响其它页面样式 */}
            <style>{`
                @keyframes custom-rotate {
                    from {
                        transform: rotate(0deg);
                    }
                    to {
                        transform: rotate(-360deg);
                    }
                }
                .custom-rotate {
                    animation: custom-rotate 3s linear infinite;
                }
            `}</style>
            {/* 旋转 180° 并沿 Y 轴翻转，使阴阳两极与两侧背景的明暗关系对应 */}
            <div className="absolute z-10 left-1/2 top-1/2 rotate-[180deg] -translate-x-[100px] -translate-y-[100px] scale-y-[-1] w-[200px] h-[200px]">
                <svg className="custom-rotate" width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="100" cy="100" r="100" fill="hsl(var(--primary))" />
                    {/* 白色区域：由两段半圆拼成的 S 形，构成阴阳分界 */}
                    <path d="M 100,0 A 100,100 0 0,1 100,200 A 50,50 0 0,0 100,100 A 50,50 0 0,1 100,0" fill="white" />
                    {/* 一对鱼眼：各自使用对方的底色，图案才符合太极意象 */}
                    <circle cx="100" cy="50" r="12.5" fill="hsl(var(--primary))" />
                    <circle cx="100" cy="150" r="12.5" fill="white" />
                </svg>
            </div>
        </>
    )
}
