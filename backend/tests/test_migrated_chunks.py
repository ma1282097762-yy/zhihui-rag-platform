from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import DocumentChunk, KnowledgeBase, KnowledgeFile


async def test_fulltext_only_chunks_are_counted_and_retrievable(
    client: AsyncClient, db_session: AsyncSession,
) -> None:
    kb = KnowledgeBase(name="迁移资料", description="没有向量的有效分块")
    db_session.add(kb)
    await db_session.flush()
    file = KnowledgeFile(knowledge_base_id=kb.id, filename="退款.md", content_type="text/markdown",
                         extension=".md", size_bytes=40, storage_key="migration-test.md",
                         checksum_sha256="a" * 64, status="completed", chunk_count=1)
    db_session.add(file)
    await db_session.flush()
    db_session.add(DocumentChunk(knowledge_base_id=kb.id, file_id=file.id, ordinal=1,
                                title="退款", content="充值后七天内可申请退款", char_count=13,
                                embedding=None, metadata_json={}))
    await db_session.commit()
    headers = {"X-Demo-Role": "manager"}
    detail = await client.get(f"/api/v1/knowledge-bases/{kb.id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["chunk_count"] == 0
    assert detail.json()["total_chunk_count"] == 1
    result = await client.post(f"/api/v1/knowledge-bases/{kb.id}/retrieval-test", headers=headers,
                               json={"query": "退款", "mode": "fulltext", "score_threshold": 0})
    assert result.status_code == 200, result.text
    assert result.json()["results"][0]["content"] == "充值后七天内可申请退款"
