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
    capability: ServiceCapability
    capabilityName: string
    defaultServiceName: string
    defaultServiceDescription: string
    config: ServiceCallConfig
    sampleQuery: string
    disabled?: boolean
}

const MAX_SERVICE_CALLS = 5

const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

const getEndpoint = (serviceCall: ServiceCall, capability: ServiceCapability) =>
    capability === 'retrieval' ? `/api/service-calls/${serviceCall.id}/retrieval` : `/api/service-calls/${serviceCall.id}/chat/stream`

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
    const [createServiceOpen, setCreateServiceOpen] = useState(false)
    const [apiSheetOpen, setApiSheetOpen] = useState(false)
    const [createApiKeyOpen, setCreateApiKeyOpen] = useState(false)
    const [serviceCalls, setServiceCalls] = useState<ServiceCall[]>([])
    const [selectedServiceId, setSelectedServiceId] = useState<string>()
    const [selectedApiKeyId, setSelectedApiKeyId] = useState<string>()
    const [serviceCallsLoading, setServiceCallsLoading] = useState(true)
    const [serviceCreating, setServiceCreating] = useState(false)
    const [apiKeyCreating, setApiKeyCreating] = useState(false)
    const [error, setError] = useState('')
    const [serviceName, setServiceName] = useState(defaultServiceName)
    const [serviceDescription, setServiceDescription] = useState(defaultServiceDescription)
    const [apiKeyName, setApiKeyName] = useState('默认 API Key')
    const [newApiKeyName, setNewApiKeyName] = useState('')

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
    const selectedServiceCall = serviceCalls.find(serviceCall => serviceCall.id === selectedServiceId) ?? primaryServiceCall
    const selectedApiKey = selectedServiceCall?.apiKeys.find(apiKey => apiKey.id === selectedApiKeyId) ?? selectedServiceCall?.apiKeys[0]
    const endpoint = selectedServiceCall ? getEndpoint(selectedServiceCall, capability) : ''
    const requestBody = capability === 'retrieval' ? { query: sampleQuery } : { message: sampleQuery }
    const curl = selectedServiceCall
        ? [
              `curl${capability === 'knowledge_qa' ? ' -N' : ''} -X POST "${endpoint}"`,
              '  -H "Content-Type: application/json"',
              `  -H "Authorization: Bearer ${selectedApiKey?.key ?? '<API_KEY>'}"`,
              `  -d '${JSON.stringify(requestBody)}'`,
          ].join(' \\\n')
        : ''

    const openServiceDetails = (serviceCall: ServiceCall) => {
        setSelectedServiceId(serviceCall.id)
        setSelectedApiKeyId(serviceCall.apiKeys[0]?.id)
        setApiSheetOpen(true)
    }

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
                    {error && (
                        <div className="flex items-center justify-between gap-2 text-xs text-destructive" role="alert">
                            <span className="truncate">{error}</span>
                            <Button type="button" variant="ghost" size="sm" onClick={() => void loadServiceCalls()}>
                                重试
                            </Button>
                        </div>
                    )}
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

            <Sheet open={apiSheetOpen} onOpenChange={setApiSheetOpen}>
                <SheetContent className="flex w-full max-w-xl flex-col gap-6 overflow-y-auto p-6 sm:w-[36rem]">
                    <div className="grid gap-2 pr-8">
                        <SheetTitle>服务详情</SheetTitle>
                        <SheetDescription>查看服务配置、API Key 和{capabilityName}调用示例。</SheetDescription>
                    </div>

                    {selectedServiceCall && (
                        <div className="grid gap-5">
                            <div className="grid gap-1 rounded-md border bg-muted/40 p-4">
                                <p className="truncate text-sm font-medium">{selectedServiceCall.name}</p>
                                <p className="text-xs text-muted-foreground">{selectedServiceCall.description || '暂无描述'}</p>
                                <code className="mt-2 truncate text-xs text-muted-foreground">服务 ID：{selectedServiceCall.id}</code>
                            </div>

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
