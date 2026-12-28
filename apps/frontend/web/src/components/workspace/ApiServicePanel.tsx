import type { ServiceCall, ServiceCallConfig, ServiceCapability } from '@zzx-rag-ai/contracts'
import { Braces, ChevronRight, Copy, KeyRound, LoaderCircle, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { useToast } from '../../hooks/use-toast'
import { ApiRequestError } from '../../services/api'
import { createServiceApiKey, createServiceCall, listServiceCalls } from '../../services/service-calls'
import {
    Badge,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Input,
    Label,
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    Textarea,
} from '../ui'

type ApiServicePanelProps = {
    /** 能力类型：检索返回切片，知识问答返回流式回答，决定接口地址与响应协议 */
    capability: ServiceCapability
    /** 能力的展示名，用于文案拼接（如「将当前检索配置发布为服务调用」） */
    capabilityName: string
    /** 新建服务时预填的服务名称，通常按能力与知识库自动生成 */
    defaultServiceName: string
    defaultServiceDescription: string
    /** 当前工作台上已配置好的检索/问答参数，原样随服务一起发布 */
    config: ServiceCallConfig
    /** 用于生成 curl 示例的示例查询词 */
    sampleQuery: string
    /** 上游参数不全或检索未就绪时禁用创建入口 */
    disabled?: boolean
}

/** 同一种能力最多允许发布的服务调用数量，超过后创建按钮置灰 */
const MAX_SERVICE_CALLS = 5

/** 统一错误提示：优先透出后端业务错误，其余异常（网络中断等）回退到通用文案 */
const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

/** 按能力拼接调用地址：检索为同步 JSON 接口，知识问答为 SSE 流式接口 */
const getEndpoint = (serviceCall: ServiceCall, capability: ServiceCapability) =>
    capability === 'retrieval' ? `/api/service-calls/${serviceCall.id}/retrieval` : `/api/service-calls/${serviceCall.id}/chat/stream`

/**
 * 「API 化」面板：把当前工作台的检索/问答配置发布为可外部调用的服务。
 * 面板内含三块能力：服务调用列表与创建、服务详情抽屉（API Key + 请求地址 + curl 示例）、
 * 以及为已有服务追加 API Key。列表数据在挂载及能力切换时从后端拉取。
 */
export function ApiServicePanel({
    capability,
    capabilityName,
    defaultServiceName,
    defaultServiceDescription,
    config,
    sampleQuery,
    disabled = false,
}: ApiServicePanelProps) {
    const { toast } = useToast()
    // 三个浮层的开关：创建服务、服务详情抽屉、追加 API Key
    const [createServiceOpen, setCreateServiceOpen] = useState(false)
    const [apiSheetOpen, setApiSheetOpen] = useState(false)
    const [createApiKeyOpen, setCreateApiKeyOpen] = useState(false)
    // 服务调用列表与当前查看的服务 / API Key；未显式选择时回退到第一个
    const [serviceCalls, setServiceCalls] = useState<ServiceCall[]>([])
    const [selectedServiceId, setSelectedServiceId] = useState<string>()
    const [selectedApiKeyId, setSelectedApiKeyId] = useState<string>()
    // 列表加载与两类异步提交的进行中标记，用于禁用按钮、防止重复提交
    const [serviceCallsLoading, setServiceCallsLoading] = useState(true)
    const [serviceCreating, setServiceCreating] = useState(false)
    const [apiKeyCreating, setApiKeyCreating] = useState(false)
    const [error, setError] = useState('')
    // 创建表单字段；服务名与描述用 props 预填，API Key 默认一条「默认 API Key」
    const [serviceName, setServiceName] = useState(defaultServiceName)
    const [serviceDescription, setServiceDescription] = useState(defaultServiceDescription)
    const [apiKeyName, setApiKeyName] = useState('默认 API Key')
    const [newApiKeyName, setNewApiKeyName] = useState('')

    // 拉取当前能力的服务调用列表；useCallback 依赖 capability，能力切换时会自动重新触发
    const loadServiceCalls = useCallback(async () => {
        setServiceCallsLoading(true)
        setError('')
        try {
            const response = await listServiceCalls(capability)
            setServiceCalls(response.data)
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setServiceCallsLoading(false)
        }
    }, [capability])

    useEffect(() => {
        void loadServiceCalls()
    }, [loadServiceCalls])

    const primaryServiceCall = serviceCalls[0]
    // 选中的服务可能已被删除或尚未选择，回退到列表首个，保证详情抽屉始终有内容
    const selectedServiceCall = serviceCalls.find(serviceCall => serviceCall.id === selectedServiceId) ?? primaryServiceCall
    const selectedApiKey = selectedServiceCall?.apiKeys.find(apiKey => apiKey.id === selectedApiKeyId) ?? selectedServiceCall?.apiKeys[0]
    const endpoint = selectedServiceCall ? getEndpoint(selectedServiceCall, capability) : ''
    // 两种能力入参字段不同：检索用 query，问答用 message
    const requestBody = capability === 'retrieval' ? { query: sampleQuery } : { message: sampleQuery }
    // 拼接可直接粘贴执行的 curl；问答为流式接口需 -N 关闭缓冲，未取到 Key 时用占位符提示替换
    const curl = selectedServiceCall
        ? [
              `curl${capability === 'knowledge_qa' ? ' -N' : ''} -X POST "${endpoint}"`,
              '  -H "Content-Type: application/json"',
              `  -H "Authorization: Bearer ${selectedApiKey?.key ?? '<API_KEY>'}"`,
              `  -d '${JSON.stringify(requestBody)}'`,
          ].join(' \\\n')
        : ''

    // 打开服务详情：默认选中服务下的第一个 API Key，让请求示例可直接展示
    const openServiceDetails = (serviceCall: ServiceCall) => {
        setSelectedServiceId(serviceCall.id)
        setSelectedApiKeyId(serviceCall.apiKeys[0]?.id)
        setApiSheetOpen(true)
    }

    // 创建服务 + 首个 API Key：接口分两步调用，先建服务再建 Key，成功后把合并结果插到列表头部
    const handleCreateService = async () => {
        if (!serviceName.trim() || !apiKeyName.trim() || disabled || serviceCreating || serviceCalls.length >= MAX_SERVICE_CALLS) {
            return
        }

        setServiceCreating(true)
        setError('')
        try {
            const serviceResponse = await createServiceCall({
                capability,
                name: serviceName.trim(),
                description: serviceDescription.trim(),
                config,
            })
            const apiKeyResponse = await createServiceApiKey(serviceResponse.data.id, { name: apiKeyName.trim() })
            const createdService = { ...serviceResponse.data, apiKeys: [apiKeyResponse.data] }
            setServiceCalls(current => [createdService, ...current])
            setCreateServiceOpen(false)
            toast({ title: '服务调用创建成功', description: '已生成 API Key 和调用配置' })
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setServiceCreating(false)
        }
    }

    // 为当前服务追加一个 API Key，并立即切换为选中态，方便复制新 Key
    const handleCreateApiKey = async () => {
        if (!selectedServiceCall || !newApiKeyName.trim() || apiKeyCreating) {
            return
        }

        setApiKeyCreating(true)
        setError('')
        try {
            const response = await createServiceApiKey(selectedServiceCall.id, { name: newApiKeyName.trim() })
            setServiceCalls(current =>
                current.map(serviceCall =>
                    serviceCall.id === selectedServiceCall.id
                        ? { ...serviceCall, apiKeys: [...serviceCall.apiKeys, response.data] }
                        : serviceCall
                )
            )
            setSelectedApiKeyId(response.data.id)
            setNewApiKeyName('')
            setCreateApiKeyOpen(false)
            toast({ title: 'API Key 创建成功' })
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setApiKeyCreating(false)
        }
    }

    const copyApiKey = () => {
        if (!selectedApiKey) {
            return
        }
        void navigator.clipboard?.writeText(selectedApiKey.key)
        toast({ title: 'API Key 已复制' })
    }

    return (
        <>
            {/* 服务调用卡片：展示已发布数量与列表，并提供「创建服务」和「查看调用」两个入口 */}
            <Card className="gap-4 py-5 shadow-none">
                <CardHeader className="gap-2 px-5">
                    <CardTitle className="flex items-center gap-2 text-sm">
                        <Braces className="size-4" aria-hidden="true" />
                        API 化
                    </CardTitle>
                    <CardDescription>
                        将当前{capabilityName}配置发布为服务调用，最多创建 {MAX_SERVICE_CALLS} 个（{serviceCalls.length}/{MAX_SERVICE_CALLS}
                        ）
                    </CardDescription>
                </CardHeader>
                {/* 列表三态：加载中 → 已发布服务（点击进入详情）→ 空态提示 */}
                <CardContent className="grid gap-3 px-5">
                    {serviceCallsLoading ? (
                        <div className="flex items-center gap-2 rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">
                            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                            正在加载服务调用
                        </div>
                    ) : serviceCalls.length > 0 ? (
                        <div className="grid gap-2" aria-label="服务调用列表">
                            {serviceCalls.map(serviceCall => (
                                <Button
                                    key={serviceCall.id}
                                    type="button"
                                    variant="outline"
                                    className="h-auto justify-between gap-3 p-3 text-left"
                                    aria-label={`查看服务 ${serviceCall.name}`}
                                    onClick={() => openServiceDetails(serviceCall)}
                                >
                                    <span className="min-w-0 truncate text-sm font-medium">{serviceCall.name}</span>
                                    <span className="flex shrink-0 items-center gap-2">
                                        <Badge variant="secondary">{serviceCall.apiKeys.length} 个 Key</Badge>
                                        <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                                    </span>
                                </Button>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">暂无服务调用</div>
                    )}
                    {/* 加载/创建失败时就地提示，并提供重试，避免用户刷新整页 */}
                    {error && (
                        <div className="flex items-center justify-between gap-2 text-xs text-destructive" role="alert">
                            <span className="truncate">{error}</span>
                            <Button type="button" variant="ghost" size="sm" onClick={() => void loadServiceCalls()}>
                                重试
                            </Button>
                        </div>
                    )}
                    {/* 主操作区：左侧创建服务（达上限或参数不全时置灰），右侧直接打开首个服务的调用详情 */}
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                            type="button"
                            size="sm"
                            disabled={disabled || serviceCreating || serviceCalls.length >= MAX_SERVICE_CALLS}
                            onClick={() => setCreateServiceOpen(true)}
                        >
                            {serviceCreating ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
                            创建服务
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!primaryServiceCall}
                            onClick={() => primaryServiceCall && openServiceDetails(primaryServiceCall)}
                        >
                            API 调用
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* 创建服务弹窗：填写服务名称/描述与首个 API Key 名称，确认后一次性创建 */}
            <Dialog open={createServiceOpen} onOpenChange={setCreateServiceOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>创建服务调用</DialogTitle>
                        <DialogDescription>将当前{capabilityName}配置发布为可通过 API 调用的知识服务。</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor={`${capability}-service-name`}>服务调用名称</Label>
                            <Input
                                id={`${capability}-service-name`}
                                value={serviceName}
                                maxLength={100}
                                onChange={event => setServiceName(event.target.value)}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor={`${capability}-service-description`}>描述</Label>
                            <Textarea
                                id={`${capability}-service-description`}
                                value={serviceDescription}
                                maxLength={500}
                                onChange={event => setServiceDescription(event.target.value)}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor={`${capability}-api-key-name`}>API Key 名称</Label>
                            <Input
                                id={`${capability}-api-key-name`}
                                value={apiKeyName}
                                maxLength={100}
                                onChange={event => setApiKeyName(event.target.value)}
                            />
                        </div>
                        <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                            创建服务时会同时生成第一个 API Key；之后可在服务详情中继续创建多个 Key。
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={serviceCreating} onClick={() => setCreateServiceOpen(false)}>
                            取消
                        </Button>
                        <Button
                            type="button"
                            disabled={!serviceName.trim() || !apiKeyName.trim() || serviceCreating}
                            onClick={() => void handleCreateService()}
                        >
                            {serviceCreating && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                            确认创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* 服务详情抽屉：查看服务信息、切换/新建 API Key，并复制可直接执行的调用示例 */}
            <Sheet open={apiSheetOpen} onOpenChange={setApiSheetOpen}>
                <SheetContent className="flex w-full max-w-xl flex-col gap-6 overflow-y-auto p-6 sm:w-[36rem]">
                    <div className="grid gap-2 pr-8">
                        <SheetTitle>服务详情</SheetTitle>
                        <SheetDescription>查看服务配置、API Key 和{capabilityName}调用示例。</SheetDescription>
                    </div>

                    {selectedServiceCall && (
                        <div className="grid gap-5">
                            {/* 服务基本信息：名称、描述与服务 ID */}
                            <div className="grid gap-1 rounded-md border bg-muted/40 p-4">
                                <p className="truncate text-sm font-medium">{selectedServiceCall.name}</p>
                                <p className="text-xs text-muted-foreground">{selectedServiceCall.description || '暂无描述'}</p>
                                <code className="mt-2 truncate text-xs text-muted-foreground">服务 ID：{selectedServiceCall.id}</code>
                            </div>

                            {/* API Key 列表：点击切换当前 Key，当前项以 secondary 样式高亮 */}
                            <div className="grid gap-2">
                                <div className="flex items-center justify-between gap-3">
                                    <Label>API Key</Label>
                                    <Button type="button" size="sm" variant="outline" onClick={() => setCreateApiKeyOpen(true)}>
                                        <Plus aria-hidden="true" />
                                        创建 API Key
                                    </Button>
                                </div>
                                <div className="grid gap-2">
                                    {selectedServiceCall.apiKeys.map(apiKey => (
                                        <Button
                                            key={apiKey.id}
                                            type="button"
                                            variant={selectedApiKey?.id === apiKey.id ? 'secondary' : 'outline'}
                                            className="h-auto justify-between gap-3 p-3 text-left"
                                            aria-label={`查看 API Key ${apiKey.name}`}
                                            onClick={() => setSelectedApiKeyId(apiKey.id)}
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <KeyRound className="size-4 shrink-0" aria-hidden="true" />
                                                <span className="truncate">{apiKey.name}</span>
                                            </span>
                                            <code className="max-w-36 truncate text-xs text-muted-foreground">{apiKey.key}</code>
                                        </Button>
                                    ))}
                                </div>
                            </div>

                            {selectedApiKey && (
                                <div className="grid gap-5">
                                    {/* 当前选中 Key：只读展示并支持一键复制 */}
                                    <div className="grid gap-2">
                                        <Label>当前 API Key</Label>
                                        <div className="flex items-center gap-2 rounded-md border p-3">
                                            <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
                                            <code className="min-w-0 flex-1 truncate text-sm">{selectedApiKey.key}</code>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label="复制 API Key"
                                                onClick={copyApiKey}
                                            >
                                                <Copy aria-hidden="true" />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* 请求地址与 curl 示例：地址由能力决定，示例已带上当前 Key 与示例查询词 */}
                                    <div className="grid gap-2">
                                        <Label>请求地址</Label>
                                        <code className="overflow-x-auto rounded-md bg-muted p-3 text-sm">{endpoint}</code>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label>请求示例</Label>
                                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-sm leading-6">
                                            {curl}
                                        </pre>
                                    </div>

                                    {/* 按能力说明响应协议，提示调用方用 SSE 还是 JSON 解析响应 */}
                                    <p className="text-sm leading-6 text-muted-foreground">
                                        {capability === 'knowledge_qa'
                                            ? '响应类型为 text/event-stream，依次返回检索、思考、答案和统计事件。'
                                            : '响应类型为 application/json，返回按相似度排序的知识库切片。'}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </SheetContent>
            </Sheet>

            {/* 追加 API Key 弹窗：为当前服务生成新的调用凭证，便于按环境/调用方区分配额 */}
            <Dialog open={createApiKeyOpen} onOpenChange={setCreateApiKeyOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>创建 API Key</DialogTitle>
                        <DialogDescription>为「{selectedServiceCall?.name}」创建一个新的调用凭证。</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor={`${capability}-new-api-key-name`}>API Key 名称</Label>
                        <Input
                            id={`${capability}-new-api-key-name`}
                            value={newApiKeyName}
                            maxLength={100}
                            placeholder="例如：生产环境"
                            onChange={event => setNewApiKeyName(event.target.value)}
                        />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={apiKeyCreating} onClick={() => setCreateApiKeyOpen(false)}>
                            取消
                        </Button>
                        <Button type="button" disabled={!newApiKeyName.trim() || apiKeyCreating} onClick={() => void handleCreateApiKey()}>
                            {apiKeyCreating && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                            确认创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
