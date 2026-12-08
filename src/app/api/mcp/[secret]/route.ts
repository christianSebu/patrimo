import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { secretMcpValide } from "@/lib/mcp/acces";
import { creerServeurMcp } from "@/lib/mcp/serveur";

// Serveur MCP (#35) : https://<domaine>/api/mcp/<MCP_SECRET>, à ajouter comme
// connecteur personnalisé dans Claude. Sans MCP_SECRET, ou avec un autre
// secret, 404 : rien ne révèle que le serveur existe.
export const maxDuration = 60;

async function traiter(request: Request, { params }: { params: Promise<{ secret: string }> }) {
  if (!secretMcpValide((await params).secret)) return new Response("Not Found", { status: 404 });
  // Mode sans état : un serveur et un transport par requête.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await creerServeurMcp().connect(transport);
  return transport.handleRequest(request);
}

export { traiter as GET, traiter as POST, traiter as DELETE };
