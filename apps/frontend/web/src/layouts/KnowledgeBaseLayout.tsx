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
import type { DocumentItem } from '../pages/documents/document-model'
import { ApiRequestError } from '../services/api'
import { getKnowledgeBase } from '../services/knowledge-bases'

type KnowledgeBaseSection = 'documents' | 'chunks'

const sections: Array<{ value: KnowledgeBaseSection; label: string; icon: typeof FileText }> = [
    { value: 'documents', label: '文档管理', icon: FileText },
    { value: 'chunks', label: '切片管理', icon: Layers3 },
]

function KnowledgeBaseBreadcrumb({ knowledgeBase, isUploadPage }: { knowledgeBase: KnowledgeBase; isUploadPage: boolean }) {
    if (isUploadPage) {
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

function KnowledgeBaseTabs({ knowledgeBase, activeSection }: { knowledgeBase: KnowledgeBase; activeSection: KnowledgeBaseSection }) {
    const navigate = useNavigate()

    return (
        <Tabs
            value={activeSection}
            onValueChange={value => {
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

const getSection = (pathname: string): KnowledgeBaseSection => (pathname.endsWith('/chunks') ? 'chunks' : 'documents')

export function KnowledgeBaseLayout() {
    const { knowledgeBaseId } = useParams()
    const location = useLocation()
    const parsedKnowledgeBaseId = Number(knowledgeBaseId)
    const hasValidKnowledgeBaseId = Number.isInteger(parsedKnowledgeBaseId) && parsedKnowledgeBaseId > 0
    const [loadResult, setLoadResult] = useState<{
        knowledgeBaseId: number
        knowledgeBase: KnowledgeBase | null
        error: string
    } | null>(null)
    const [documentsByKnowledgeBase, setDocumentsByKnowledgeBase] = useState<Record<number, DocumentItem[]>>({})
    const currentLoadResult = loadResult?.knowledgeBaseId === parsedKnowledgeBaseId ? loadResult : null
    const knowledgeBase = currentLoadResult?.knowledgeBase ?? null
    const error = currentLoadResult?.error ?? ''
    const loading = hasValidKnowledgeBaseId && !currentLoadResult
    const isUploadPage = location.pathname.endsWith('/documents/upload')
    const activeSection = getSection(location.pathname)
    const documents = documentsByKnowledgeBase[parsedKnowledgeBaseId] ?? []

    const addDocument = (document: DocumentItem) => {
        setDocumentsByKnowledgeBase(current => ({
            ...current,
            [parsedKnowledgeBaseId]: [...(current[parsedKnowledgeBaseId] ?? []), document],
        }))
    }

    useEffect(() => {
        if (!hasValidKnowledgeBaseId) {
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
                        error: requestError instanceof ApiRequestError ? requestError.message : '知识库加载失败',
                    })
                }
            })

        return () => {
            active = false
        }
    }, [hasValidKnowledgeBaseId, parsedKnowledgeBaseId])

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
            {...(isUploadPage ? { contentClassName: 'overflow-hidden pb-0 sm:pb-0' } : {})}
        >
            <div className={isUploadPage ? 'flex h-full min-h-0 flex-col' : 'grid gap-6'}>
                {!isUploadPage && <KnowledgeBaseTabs knowledgeBase={knowledgeBase} activeSection={activeSection} />}
                <div className={isUploadPage ? 'min-h-0 flex-1' : undefined}>
                    <Outlet key={knowledgeBase.id} context={{ knowledgeBase, documents, addDocument }} />
                </div>
            </div>
        </WorkspacePage>
    )
}
