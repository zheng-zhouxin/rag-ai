import { FileText, Upload, X } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Button, Input, Label } from '../../components/ui'
import { useToast } from '../../hooks/use-toast'
import { useKnowledgeBaseContext } from '../../layouts/knowledge-base-context'
import { ApiRequestError } from '../../services/api'
import { processDocument, uploadDocument, vectorizeDocument } from '../../services/documents'
import { ChunkStrategySelector } from './ChunkStrategySelector'
import { acceptedDocumentTypes, type ChunkStrategy, supportedDocumentExtensions } from './document-model'

/**
 * 文档上传页：先在本地校验文件类型，再串联「上传 -> 切片 -> 向量化」三个接口，
 * 全部成功后回到文档列表；任一步失败都把后端错误展示在参数区下方。
 */
export function UploadDocumentPage() {
    const { knowledgeBase } = useKnowledgeBaseContext()
    const navigate = useNavigate()
    const { toast } = useToast()
    const [file, setFile] = useState<File | null>(null)
    // 切分方式与参数：默认智能切分；长度与重叠以字符串保存，提交前再转数字校验。
    const [strategy, setStrategy] = useState<ChunkStrategy>('intelligent')
    const [chunkSize, setChunkSize] = useState('1000')
    const [chunkOverlap, setChunkOverlap] = useState('100')
    // 三个错误分别对应文件选择、切分参数与接口调用，互不覆盖。
    const [fileError, setFileError] = useState('')
    const [configError, setConfigError] = useState('')
    const [uploadError, setUploadError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    // 取消与导入成功后都回到文档列表。
    const documentsPath = `/knowledge-bases/${knowledgeBase.id}/documents`

    // 仅按扩展名做前置校验，真正的格式解析与内容识别交给后端。
    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const selectedFile = event.target.files?.[0]

        if (!selectedFile) {
            return
        }

        const extension = selectedFile.name.split('.').pop()?.toLocaleLowerCase() ?? ''
        // 类型不在白名单时清空选择并重置 input，保证同一文件下次选择仍能触发 change。
        if (!supportedDocumentExtensions.includes(extension)) {
            setFile(null)
            setFileError('请选择 PDF、图片、Excel、Word 或 Markdown 文件')
            event.target.value = ''
            return
        }

        setFile(selectedFile)
        setFileError('')
        event.target.value = ''
    }

    // 依次执行上传、切片、向量化，三步都成功才算导入完成。
    const handleComplete = async () => {
        if (!file) {
            setFileError('请先选择需要上传的文档')
            return
        }

        // 切片长度限制在 100-4000，重叠长度必须小于切片长度，否则后端会拒绝。
        const normalizedChunkSize = Number(chunkSize)
        const normalizedChunkOverlap = Number(chunkOverlap)
        if (
            !Number.isInteger(normalizedChunkSize) ||
            normalizedChunkSize < 100 ||
            normalizedChunkSize > 4000 ||
            !Number.isInteger(normalizedChunkOverlap) ||
            normalizedChunkOverlap < 0 ||
            normalizedChunkOverlap >= normalizedChunkSize
        ) {
            setConfigError('切片长度需为 100-4000，重叠长度需小于切片长度')
            return
        }

        setIsSubmitting(true)
        setUploadError('')
        try {
            // 后续两步都依赖上一步返回的文档 ID，因此必须串行调用。
            const uploadResponse = await uploadDocument(knowledgeBase.id, file, {
                strategy,
                chunkSize: normalizedChunkSize,
                chunkOverlap: normalizedChunkOverlap,
            })
            await processDocument(knowledgeBase.id, uploadResponse.data.id)
            await vectorizeDocument(knowledgeBase.id, uploadResponse.data.id)
            toast({ variant: 'success', title: '文档导入完成', description: `${file.name} 已完成上传、切片和向量化。` })
            void navigate(documentsPath)
        } catch (requestError) {
            const message = requestError instanceof ApiRequestError ? requestError.message : '文档导入失败，请稍后重试'
            setUploadError(message)
            toast({ variant: 'destructive', title: '文档导入失败', description: message })
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className="flex h-full min-h-0 flex-col">
            {/* 表单区可滚动，底部操作条常驻 */}
            <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="grid gap-8 pb-8">
                    {/* 第一步：选择文档，并提示支持的文件类型 */}
                    <section className="grid gap-4" aria-labelledby="upload-file-title">
                        <div className="grid gap-1">
                            <h3 id="upload-file-title" className="text-sm font-semibold">
                                选择文档
                            </h3>
                            <p className="text-xs text-muted-foreground">PDF、图片、Excel、Word、Markdown</p>
                        </div>

                        {/* 已选文件展示名称与大小并可移除；未选择时给出虚线选择区 */}
                        {file ? (
                            <div className="flex min-h-20 items-center justify-between gap-4 rounded-lg border px-4 py-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                                        <FileText className="size-4" aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">{file.name}</p>
                                        <p className="text-xs text-muted-foreground">{Math.max(1, Math.ceil(file.size / 1024))} KB</p>
                                    </div>
                                </div>
                                <Button type="button" variant="ghost" size="icon" aria-label="移除文档" onClick={() => setFile(null)}>
                                    <X aria-hidden="true" />
                                </Button>
                            </div>
                        ) : (
                            <div className="grid min-h-36 place-items-center rounded-lg border border-dashed p-6 text-center">
                                <div className="grid justify-items-center gap-3">
                                    <Upload className="size-6 text-muted-foreground" aria-hidden="true" />
                                    <Button asChild type="button" variant="outline">
                                        <label htmlFor="upload-document-file">选择文件</label>
                                    </Button>
                                    <input
                                        id="upload-document-file"
                                        className="hidden"
                                        type="file"
                                        accept={acceptedDocumentTypes}
                                        aria-label="选择上传文档"
                                        onChange={handleFileChange}
                                    />
                                </div>
                            </div>
                        )}
                        {fileError && (
                            <p role="alert" className="text-sm text-destructive">
                                {fileError}
                            </p>
                        )}
                    </section>

                    {/* 第二步：选择切分方式，卡片式单选 */}
                    <section className="grid gap-4" aria-labelledby="chunk-strategy-title">
                        <div className="grid gap-1">
                            <h3 id="chunk-strategy-title" className="text-sm font-semibold">
                                选择切分方式
                            </h3>
                            <p className="text-xs text-muted-foreground">选择一种适合当前文档结构的处理方式。</p>
                        </div>
                        <ChunkStrategySelector value={strategy} onValueChange={setStrategy} />
                    </section>

                    {/* 第三步：切分参数，说明文案随所选策略变化 */}
                    <section className="grid gap-4" aria-labelledby="chunk-config-title">
                        <div className="grid gap-1">
                            <h3 id="chunk-config-title" className="text-sm font-semibold">
                                切分参数
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                {strategy === 'intelligent'
                                    ? '优先保留文件结构，仅在单个结构单元超长时按以下参数继续切分。'
                                    : '配置生成切片的长度和上下文重叠范围。'}
                            </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="chunk-size">切片长度</Label>
                                <Input
                                    id="chunk-size"
                                    type="number"
                                    min={100}
                                    max={4000}
                                    value={chunkSize}
                                    onChange={event => {
                                        setChunkSize(event.target.value)
                                        setConfigError('')
                                    }}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="chunk-overlap">重叠长度</Label>
                                <Input
                                    id="chunk-overlap"
                                    type="number"
                                    min={0}
                                    value={chunkOverlap}
                                    onChange={event => {
                                        setChunkOverlap(event.target.value)
                                        setConfigError('')
                                    }}
                                />
                            </div>
                        </div>
                        {configError && (
                            <p role="alert" className="text-sm text-destructive">
                                {configError}
                            </p>
                        )}
                        {uploadError && (
                            <p role="alert" className="text-sm text-destructive">
                                {uploadError}
                            </p>
                        )}
                    </section>
                </div>
            </div>

            {/* 底部操作条：取消返回文档列表，完成触发整条导入流程 */}
            <div
                role="group"
                aria-label="导入操作"
                className="-mx-4 flex shrink-0 justify-end gap-3 border-t bg-background px-4 py-4 sm:-mx-6 sm:px-6"
            >
                <Button variant="outline" asChild>
                    <Link to={documentsPath}>取消</Link>
                </Button>
                <Button type="button" disabled={!file || isSubmitting} onClick={() => void handleComplete()}>
                    {isSubmitting ? '处理中...' : '完成'}
                </Button>
            </div>
        </div>
    )
}
