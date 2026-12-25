import { Database, FileText, Layers3, LogOut, MessageCircleQuestion, SearchCode } from 'lucide-react'
import { matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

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

function WorkspaceSidebar() {
    const location = useLocation()
    const navigate = useNavigate()
    const { toast } = useToast()
    const { isMobile, setOpenMobile } = useSidebar()
    const username = getStoredUsername()?.trim() || '用户'

    const documentRouteMatch = matchPath('/knowledge-bases/:knowledgeBaseId/documents', location.pathname)
    const knowledgeBaseId = documentRouteMatch?.params.knowledgeBaseId
    const navigationItems = [
        { label: '知识库', to: '/knowledge-bases', icon: Database },
        ...(knowledgeBaseId
            ? [
                  {
                      label: '文档管理',
                      to: `/knowledge-bases/${knowledgeBaseId}/documents`,
                      icon: FileText,
                  },
              ]
            : []),
        { label: '切片管理', to: '/chunks', icon: Layers3 },
        { label: '检索调试', to: '/debug', icon: SearchCode },
        { label: '知识问答', to: '/qa', icon: MessageCircleQuestion },
    ]
    const closeMobileSidebar = () => {
        if (isMobile) {
            setOpenMobile(false)
        }
    }

    const handleLogout = () => {
        const redirect = `${location.pathname}${location.search}`

        void logout().catch(() => undefined)
        clearAuthSession()
        toast({ title: '退出登录' })
        navigate(`/account/login?redirect=${encodeURIComponent(redirect)}`, { replace: true })
    }

    return (
        <Sidebar>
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

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>工作台</SidebarGroupLabel>
                    <SidebarMenu>
                        {navigationItems.map(item => {
                            const isActive = location.pathname === item.to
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

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <div className="flex h-12 items-center gap-3 px-2">
                            <Avatar className="size-8">
                                <AvatarFallback className="text-xs font-medium">{username.slice(0, 1).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 leading-tight">
                                <p className="truncate text-sm font-medium">{username}</p>
                                <p className="truncate text-xs text-muted-foreground">XXX公司</p>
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

export function WorkspaceLayout() {
    return (
        <SidebarProvider>
            <WorkspaceSidebar />
            <SidebarInset>
                <Outlet />
            </SidebarInset>
        </SidebarProvider>
    )
}
