import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { FileText, Layers3, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'

import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
    Button,
    Tabs,
    TabsList,
    TabsTrigger,
} from '../components/ui'
import { WorkspacePage } from '../components/workspace/WorkspacePage'
import { ApiRequestError } from '../services/api'
import { getKnowledgeBase } from '../services/knowledge-bases'

/** 知识库详情下的子页面标识，与路由末段保持一致，同时用于驱动 Tab 选中态 */
type KnowledgeBaseSection = 'documents' | 'chunks'

/**
 * 子页面 Tab 配置表：数组顺序即展示顺序，value 会直接拼接到路由末尾，
 * icon 复用 lucide 组件类型，便于后续增删子页面时只改这一处。
 */
const sections: Array<{ value: KnowledgeBaseSection; label: string; icon: typeof FileText }> = [
    { value: 'documents', label: '文档管理', icon: FileText },
    { value: 'chunks', label: '切片管理', icon: Layers3 },
]

/**
 * 知识库页面顶部面包屑。
 * 导入数据属于文档管理的三级页面，因此面包屑多一层并回退到「知识库详情」；
 * 其余子页面则为「知识库 / 知识库名称」，让用户始终能确认当前所处的知识库。
 */
function KnowledgeBaseBreadcrumb({ knowledgeBase, isUploadPage }: { knowledgeBase: KnowledgeBase; isUploadPage: boolean }) {
    if (isUploadPage) {
        // 导入页：第一级指回当前知识库的文档列表，而非知识库总列表
        return (
            <Breadcrumb>
                <BreadcrumbList>
                    <BreadcrumbItem>
                        <BreadcrumbLink asChild>
                            <Link to={`/knowledge-bases/${knowledgeBase.id}/documents`}>知识库详情</Link>
                        </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbPage>导入数据</BreadcrumbPage>
                    </BreadcrumbItem>
                </BreadcrumbList>
            </Breadcrumb>
        )
    }

    // 常规子页面：知识库总列表 → 当前知识库名称，末级不可点击
    return (
        <Breadcrumb>
            <BreadcrumbList>
                <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                        <Link to="/knowledge-bases">知识库</Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                    <BreadcrumbPage>{knowledgeBase.name}</BreadcrumbPage>
                </BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
    )
}

/**
 * 知识库内容切换 Tab。
 * 选中态完全由路由推导（受控 value），点击仅做导航而不维护本地 state，
 * 这样刷新页面、浏览器前进/后退都能正确反映当前子页面。
 */
function KnowledgeBaseTabs({ knowledgeBase, activeSection }: { knowledgeBase: KnowledgeBase; activeSection: KnowledgeBaseSection }) {
    const navigate = useNavigate()

    return (
        <Tabs
            className="shrink-0"
            value={activeSection}
            onValueChange={value => {
                // value 是 string，先收窄成合法子页面标识再拼接路由，避免拼出无效地址
                if (value === 'documents' || value === 'chunks') {
                    void navigate(`/knowledge-bases/${knowledgeBase.id}/${value}`)
                }
            }}
        >
            <TabsList aria-label="知识库内容">
                {sections.map(section => {
                    const Icon = section.icon

                    return (
                        <TabsTrigger key={section.value} value={section.value}>
                            <Icon aria-hidden="true" />
                            {section.label}
                        </TabsTrigger>
                    )
                })}
            </TabsList>
        </Tabs>
    )
}

/** 从当前路由末段解析出激活的子页面；未命中（如上传页）时回落到文档管理，保证 Tab 始终有选中项 */
const getSection = (pathname: string): KnowledgeBaseSection => (pathname.endsWith('/chunks') ? 'chunks' : 'documents')

/**
 * 知识库详情布局（嵌套路由父级）。
 * 职责：校验路由中的知识库 id、拉取知识库基础信息、渲染面包屑与子页面 Tab，
 * 并把知识库对象通过 Outlet context 下发给子路由；数据未就绪时用整页占位，
 * 避免子页面在缺少知识库数据的情况下渲染。
 */
export function KnowledgeBaseLayout() {
    const { knowledgeBaseId } = useParams()
    const location = useLocation()
    const parsedKnowledgeBaseId = Number(knowledgeBaseId)
    // 路由参数可能非法（缺省、NaN、0、负数），只有正整数才发请求，避免必然失败的调用
    const hasValidKnowledgeBaseId = Number.isInteger(parsedKnowledgeBaseId) && parsedKnowledgeBaseId > 0
    // 结果里带上对应的知识库 id：切换知识库时可直接判定旧数据已过期，无需额外重置 state
    const [loadResult, setLoadResult] = useState<{
        knowledgeBaseId: number
        knowledgeBase: KnowledgeBase | null
        error: string
    } | null>(null)
    const currentLoadResult = loadResult?.knowledgeBaseId === parsedKnowledgeBaseId ? loadResult : null
    const knowledgeBase = currentLoadResult?.knowledgeBase ?? null
    const error = currentLoadResult?.error ?? ''
    const loading = hasValidKnowledgeBaseId && !currentLoadResult
    const isUploadPage = location.pathname.endsWith('/documents/upload')
    const activeSection = getSection(location.pathname)

    // 知识库信息随 id 变化重新拉取；active 标记用于丢弃路由切换后迟到的响应，防止覆盖新数据
    useEffect(() => {
        if (!hasValidKnowledgeBaseId) {
            // 非法 id 不发请求，交给下方渲染分支直接展示「地址无效」
            return
        }

        let active = true

        void getKnowledgeBase(parsedKnowledgeBaseId)
            .then(response => {
                if (active) {
                    setLoadResult({ knowledgeBaseId: parsedKnowledgeBaseId, knowledgeBase: response.data, error: '' })
                }
            })
            .catch(requestError => {
                if (active) {
                    setLoadResult({
                        knowledgeBaseId: parsedKnowledgeBaseId,
                        knowledgeBase: null,
                        // 后端的业务错误文案更具体，优先透出；网络等异常则回退到通用提示
                        error: requestError instanceof ApiRequestError ? requestError.message : '知识库加载失败',
                    })
                }
            })

        return () => {
            active = false
        }
    }, [hasValidKnowledgeBaseId, parsedKnowledgeBaseId])

    // id 非法或请求失败：整页错误提示，并给出返回知识库列表的出口
    if (!hasValidKnowledgeBaseId || error) {
        return (
            <WorkspacePage title="知识库">
                <div className="grid min-h-96 place-items-center gap-3 text-center">
                    <p role="alert" className="text-sm text-destructive">
                        {hasValidKnowledgeBaseId ? error : '知识库地址无效'}
                    </p>
                    <Button type="button" variant="outline" size="sm" asChild>
                        <Link to="/knowledge-bases">返回知识库</Link>
                    </Button>
                </div>
            </WorkspacePage>
        )
    }

    // 加载中，或拿到的数据与当前路由 id 不一致（刚从别的知识库切过来）时，同样展示加载态
    if (loading || !knowledgeBase || knowledgeBase.id !== parsedKnowledgeBaseId) {
        return (
            <WorkspacePage title="知识库">
                <div className="flex min-h-96 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    正在加载知识库
                </div>
            </WorkspacePage>
        )
    }

    return (
        <WorkspacePage
            title={<KnowledgeBaseBreadcrumb knowledgeBase={knowledgeBase} isUploadPage={isUploadPage} />}
            contentClassName={isUploadPage ? 'overflow-hidden pb-0 sm:pb-0' : 'overflow-hidden'}
        >
            {/* 导入页要让上传区占满可视高度，因此隐藏 Tab；其余子页面保留 Tab 与固定间距 */}
            <div className={isUploadPage ? 'flex h-full min-h-0 flex-col' : 'flex h-full min-h-0 flex-col gap-6'}>
                {!isUploadPage && <KnowledgeBaseTabs knowledgeBase={knowledgeBase} activeSection={activeSection} />}
                <div className="min-h-0 flex-1">
                    {/* key 绑定知识库 id：切换知识库时强制重建子路由，清掉上一个知识库残留的页面状态 */}
                    <Outlet key={knowledgeBase.id} context={{ knowledgeBase }} />
                </div>
            </div>
        </WorkspacePage>
    )
}
