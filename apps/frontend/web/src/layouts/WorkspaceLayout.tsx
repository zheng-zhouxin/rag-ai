import { Database, LogOut, MessageCircleQuestion, SearchCode } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import {
    Avatar,
    AvatarFallback,
    Button,
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    useSidebar,
} from '../components/ui'
import { useToast } from '../hooks/use-toast'
import { clearAuthSession, getStoredUsername } from '../lib/auth-session'
import { logout } from '../services/auth'

/**
 * 工作台左侧导航栏。
 * 包含产品标识、一级导航（知识库 / 检索调试 / 知识问答）以及底部当前用户与退出入口；
 * 移动端选中导航项后需主动收起抽屉，桌面端侧栏常驻则无需处理。
 */
function WorkspaceSidebar() {
    const location = useLocation()
    const navigate = useNavigate()
    const { toast } = useToast()
    const { isMobile, setOpenMobile } = useSidebar()
    // 用户名从本地会话读取，缺失时用占位文案兜底，避免头像/标题出现空白
    const username = getStoredUsername()?.trim() || '用户'
    const navigationItems = [
        { label: '知识库', to: '/knowledge-bases', icon: Database },
        { label: '检索调试', to: '/debug', icon: SearchCode },
        { label: '知识问答', to: '/qa', icon: MessageCircleQuestion },
    ]

    const closeMobileSidebar = () => {
        if (isMobile) {
            setOpenMobile(false)
        }
    }

    // 退出登录：先尽力通知后端注销（失败不阻塞），再清理本地会话，最后带上当前地址跳登录页以便登录后回跳
    const handleLogout = () => {
        const redirect = `${location.pathname}${location.search}`

        void logout().catch(() => undefined)
        clearAuthSession()
        toast({ title: '退出登录' })
        navigate(`/account/login?redirect=${encodeURIComponent(redirect)}`, { replace: true })
    }

    return (
        <Sidebar>
            {/* 品牌区：logo 与产品名整体作为回到知识库首页的入口 */}
            <SidebarHeader>
                <div className="flex h-14 items-center px-2 lg:h-[60px]">
                    <NavLink
                        to="/knowledge-bases"
                        className="flex min-w-0 items-center gap-2"
                        aria-label="知识库首页"
                        onClick={closeMobileSidebar}
                    >
                        <img src="/logo.png" alt="" className="size-8 shrink-0 rounded-lg" />
                        <span className="truncate text-lg font-semibold">知识库</span>
                    </NavLink>
                </div>
            </SidebarHeader>

            {/* 一级导航：知识库作为一级栏目，其下所有子路由（详情/文档/切片）都保持高亮 */}
            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>工作台</SidebarGroupLabel>
                    <SidebarMenu>
                        {navigationItems.map(item => {
                            const isActive =
                                location.pathname === item.to ||
                                (item.to === '/knowledge-bases' && location.pathname.startsWith('/knowledge-bases/'))
                            const Icon = item.icon

                            return (
                                <SidebarMenuItem key={item.to}>
                                    <SidebarMenuButton asChild isActive={isActive}>
                                        <NavLink to={item.to} onClick={closeMobileSidebar}>
                                            <Icon />
                                            <span>{item.label}</span>
                                        </NavLink>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            )
                        })}
                    </SidebarMenu>
                </SidebarGroup>
            </SidebarContent>

            {/* 底部用户区：头像取用户名首字母，下方为退出登录 */}
            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <div className="flex h-12 items-center gap-3 px-2">
                            <Avatar className="size-8">
                                <AvatarFallback className="text-xs font-medium">{username.slice(0, 1).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 leading-tight">
                                <p className="truncate text-sm font-medium">{username}</p>
                            </div>
                        </div>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                        <Button variant="outline" size="sm" className="mt-1 w-full" onClick={handleLogout}>
                            <LogOut />
                            退出登录
                        </Button>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    )
}

/**
 * 登录后工作台的根布局：左侧导航 + 右侧内容区。
 * SidebarProvider 统一维护侧栏折叠状态，各业务布局通过 Outlet 渲染在 SidebarInset 内；
 * 高度锁定为视口高（h-svh），使内部页面自行处理滚动而不会撑出整页滚动条。
 */
export function WorkspaceLayout() {
    return (
        <SidebarProvider>
            <WorkspaceSidebar />
            <SidebarInset className="h-svh">
                {/* 子路由（知识库、检索调试、知识问答）在此渲染 */}
                <Outlet />
            </SidebarInset>
        </SidebarProvider>
    )
}
