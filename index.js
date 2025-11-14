// index.js — servidor Express + integração com Kitsu API (corrigido)
// Autor: ajustes feitos por assistente — baseado no seu envio
import express from "express";
import axios from "axios";

const app = express();
const port = process.env.PORT || 3000;

// Configurações básicas do Express / EJS
app.set("view engine", "ejs");
app.use(express.static("public"));
// Desativa cache para arquivos estáticos durante desenvolvimento

app.use(express.urlencoded({ extended: true }));

// Cria uma instância axios com baseURL e headers padrões
const api = axios.create({
  baseURL: "https://kitsu.io/api/edge",
  headers: { Accept: "application/vnd.api+json" },
  timeout: 12000, // 12s - evita requests bloqueados indefinidamente
});

/* ---------------------------
   Rota: Home (apenas renderiza)
   --------------------------- */
app.get("/", (req, res) => {
  // Renderiza index.ejs — items vazio por padrão
  res.render("index", { items: [], query: "", error: null });
});

/* ---------------------------
   Rota: /search?q=termo
   Faz a busca na Kitsu e retorna até 20 resultados
   --------------------------- */
app.get("/search", async (req, res) => {
  const q = (req.query.q || "").trim();

  if (!q) {
    return res.render("index", {
      items: [],
      query: "",
      error: "Digite um termo para buscar.",
    });
  }

  try {
    // Parâmetro correto para Kitsu: filter[text]
    const response = await api.get("/anime", {
      params: {
        "filter[text]": q,
        "page[limit]": 20,
      },
    });

    // Segurança: response.data.data pode não existir — garanta um array
    const raw = Array.isArray(response?.data?.data) ? response.data.data : [];

    // Mapeia para um formato simples que a view espera
    const items = raw.map((item) => {
      const attr = item.attributes || {};

      // título em várias possíveis chaves
      const title =
        attr.titles?.en_jp ||
        attr.titles?.en ||
        attr.canonicalTitle ||
        attr.slug ||
        "Sem título";

      const synopsis = attr.synopsis || "";
      const poster =
        attr.posterImage?.small ||
        attr.posterImage?.medium ||
        attr.posterImage?.tiny ||
        null;

      return {
        id: item.id,
        title,
        synopsis,
        poster,
      };
    });

    res.render("index", { items, query: q, error: null });
  } catch (err) {
    // Log detalhado para debug (status quando disponível)
    const status = err?.response?.status;
    console.error(
      "Erro Kitsu /search:",
      status ? `status ${status}` : "",
      err.message || err
    );

    const userMessage =
      err?.code === "ECONNABORTED"
        ? "A requisição demorou demais (timeout). Tente novamente."
        : "Erro ao buscar dados da API. Tente novamente mais tarde.";

    res.render("index", { items: [], query: q, error: userMessage });
  }
});

/* ---------------------------
   Rota: /anime/:id — detalhe por ID
   --------------------------- */
app.get("/anime/:id", async (req, res) => {
  const id = req.params.id;
  if (!id) {
    return res
      .status(400)
      .render("anime", { anime: null, error: "ID inválido." });
  }

  try {
    const response = await api.get(`/anime/${encodeURIComponent(id)}`);

    const data = response?.data?.data;
    if (!data) {
      return res
        .status(404)
        .render("anime", { anime: null, error: "Anime não encontrado." });
    }

    const a = data.attributes || {};
    const anime = {
      id: data.id,
      title:
        a.titles?.en_jp || a.titles?.en || a.canonicalTitle || "Sem título",
      synopsis: a.synopsis || "Sem sinopse.",
      posterLarge:
        a.posterImage?.large ||
        a.posterImage?.original ||
        a.posterImage?.medium ||
        null,
      episodes: a.episodeCount || "—",
      status: a.status || "—",
      startDate: a.startDate || "—",
      endDate: a.endDate || "—",
      showType: a.showType || "—",
      ratingRank: a.ratingRank || "—",
    };

    res.render("anime", { anime, error: null });
  } catch (err) {
    const status = err?.response?.status;
    console.error(
      "Erro Kitsu /anime/:id:",
      status ? `status ${status}` : "",
      err.message || err
    );

    // Mensagem genérica exibida ao usuário
    res.status(500).render("anime", {
      anime: null,
      error: "Erro ao buscar detalhes do anime.",
    });
  }
});

/* ---------------------------
   Start server
   --------------------------- */
app.listen(port, () => {
  console.log(`Server on http://localhost:${port}`);
});
