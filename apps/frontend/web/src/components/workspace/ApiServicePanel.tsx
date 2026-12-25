import { Braces, Copy, KeyRound } from 'lucide-react'
import { useState } from 'react'

import { useToast } from '../../hooks/use-toast'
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
    capabilityName: string
    defaultServiceName: string
    defaultServiceDescription: string
    endpoint: string
    sampleQuery: string
}

const apiKey = 'rag_demo_key'

export function ApiServicePanel({
    capabilityName,
    defaultServiceName,
    defaultServiceDescription,
    endpoint,
    sampleQuery,
}: ApiServicePanelProps) {
    const { toast } = useToast()
    const [createServiceOpen, setCreateServiceOpen] = useState(false)
    const [apiSheetOpen, setApiSheetOpen] = useState(false)
    const [serviceCreated, setServiceCreated] = useState(false)
    const [serviceName, setServiceName] = useState(defaultServiceName)
    const [serviceDescription, setServiceDescription] = useState(defaultServiceDescription)

    const handleCreateService = () => {
        if (!serviceName.trim()) {
            return
        }

        setServiceCreated(true)
        setCreateServiceOpen(false)
        toast({ title: '服务调用创建成功', description: '已生成 API 调用配置' })
    }

    const copyApiKey = () => {
        void navigator.clipboard?.writeText(apiKey)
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
                    <CardDescription>将当前{capabilityName}配置发布为服务调用</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 px-5">
                    {serviceCreated && (
                        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 p-3">
                            <span className="truncate text-sm font-medium">{serviceName}</span>
                            <Badge variant="secondary">已发布</Badge>
                        </div>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Button type="button" size="sm" onClick={() => setCreateServiceOpen(true)}>
                            <Braces aria-hidden="true" />
                            创建服务
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={!serviceCreated} onClick={() => setApiSheetOpen(true)}>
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
                            <Label htmlFor="service-name">服务调用名称</Label>
                            <Input id="service-name" value={serviceName} onChange={event => setServiceName(event.target.value)} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="service-description">描述</Label>
                            <Textarea
                                id="service-description"
                                value={serviceDescription}
                                maxLength={500}
                                onChange={event => setServiceDescription(event.target.value)}
                            />
                        </div>
                        <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                            创建后将生成 API Key，并沿用当前最大召回数量、相似度及混排配置。
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setCreateServiceOpen(false)}>
                            取消
                        </Button>
                        <Button type="button" disabled={!serviceName.trim()} onClick={handleCreateService}>
                            确认创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Sheet open={apiSheetOpen} onOpenChange={setApiSheetOpen}>
                <SheetContent className="flex w-full max-w-xl flex-col gap-6 overflow-y-auto p-6 sm:w-[36rem]">
                    <div className="grid gap-2 pr-8">
                        <SheetTitle>API 调用</SheetTitle>
                        <SheetDescription>使用服务地址与 API Key，将{capabilityName}能力接入业务系统。</SheetDescription>
                    </div>

                    <div className="grid gap-5">
                        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 p-4">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{serviceName}</p>
                                <p className="mt-1 truncate text-xs text-muted-foreground">{serviceDescription}</p>
                            </div>
                            <Badge variant="secondary">已发布</Badge>
                        </div>

                        <div className="grid gap-2">
                            <Label>请求地址</Label>
                            <code className="overflow-x-auto rounded-md bg-muted p-3 text-sm">{endpoint}</code>
                        </div>

                        <div className="grid gap-2">
                            <Label>API Key</Label>
                            <div className="flex items-center gap-2 rounded-md border p-3">
                                <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
                                <code className="min-w-0 flex-1 truncate text-sm">{apiKey}</code>
                                <Button type="button" variant="ghost" size="icon" aria-label="复制 API Key" onClick={copyApiKey}>
                                    <Copy aria-hidden="true" />
                                </Button>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label>请求示例</Label>
                            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-sm leading-6">
                                {`POST ${endpoint}\nAuthorization: Bearer ${apiKey}\nContent-Type: application/json\n\n{ "query": "${sampleQuery}" }`}
                            </pre>
                        </div>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    )
}
