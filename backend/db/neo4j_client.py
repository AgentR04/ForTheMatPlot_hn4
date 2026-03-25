from neo4j import AsyncGraphDatabase

class Neo4jClient:
    def __init__(self, uri, user, password):
        self.driver = AsyncGraphDatabase.driver(uri, auth=(user, password))

    async def close(self):
        await self.driver.close()

    async def execute_read(self, query: str, params: dict = {}) -> list[dict]:
        async with self.driver.session() as session:
            result = await session.execute_read(lambda tx: tx.run(query, params))
            return [record.data() for record in await result.fetch(100)]

    async def execute_write(self, query: str, params: dict = {}) -> list[dict]:
        async with self.driver.session() as session:
            result = await session.execute_write(lambda tx: tx.run(query, params))
            return [record.data() for record in await result.fetch(100)]
