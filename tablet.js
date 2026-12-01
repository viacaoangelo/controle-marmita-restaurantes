
/* ============================================================
   CONTROLE DE MARMITAS - VERSÃO TABLET
   ============================================================ */

// 1. CONFIGURAÇÃO DOS RESTAURANTES

const restaurantes = [
    { id: 1, chave: "chale", nome: "Chalé Colonia" },
    { id: 2, chave: "gottardis", nome: "Gottardis" },
    { id: 3, chave: "pizzarelli", nome: "Pizzarelli" },
    { id: 4, chave: "jacomite_burguer", nome: "Jacomite" }
];

// CONFIGURAÇÃO DOS HORÁRIOS DE FUNCIONAMENTO
// Formato: "HH:MM"

const horariosRestaurantes = {
    1: { abertura: "09:00", fechamento: "11:00" }, // Chalé Colonia
    2: { abertura: "16:00", fechamento: "20:00" }, // Gottardis
    3: { abertura: "18:00", fechamento: "20:00" }, // Pizzarelli
    4: { abertura: "18:00", fechamento: "20:00" }  // Jacomite
};

// CONFIGURAÇÃO DA API
const API_URL = "https://script.google.com/macros/s/AKfycbyDAffol1TV2rcXamYQVIGlev6rj18xjMfMfkiJQfcMzkrFphK17nNfed_0h7Z2rP2VHQ/exec";

// 2. VARIÁVEIS

let restauranteSelecionado = null;
let tagRecebida = "";
let processandoTag = false;

// 3. ELEMENTOS HTML

const container = document.querySelector(".container");
const subtitulo = document.getElementById("subtituloPrincipal");
const telaRestaurantes = document.getElementById("selecaoRestaurantes");
const areaLeitura = document.getElementById("areaLeitura");
const tituloLeitura = document.getElementById("tituloLeitura");
const logoRestauranteSelecionado = document.getElementById("logoRestauranteSelecionado");
const textoMensagem = document.getElementById("textoMensagem");
const campoNFC = document.getElementById("campoNFC");
const botaoVoltar = document.getElementById("botaoVoltar");

const botoesRestaurantes =
    telaRestaurantes.querySelectorAll(".botao-restaurante");


    // CONTROLE DE DISPONIBILIDADE DOS RESTAURANTES

function atualizarDisponibilidade() {

    const agora = new Date();
    const horarioAtual = agora.getHours() * 60 + agora.getMinutes();

    botoesRestaurantes.forEach(botao => {

        const id = Number(botao.dataset.restaurante);
        const horario = horariosRestaurantes[id];

        if (!horario) return;

        const [horaAbertura, minutoAbertura] =
            horario.abertura.split(":").map(Number);

        const [horaFechamento, minutoFechamento] =
            horario.fechamento.split(":").map(Number);

        const inicio = horaAbertura * 60 + minutoAbertura;
        const fim = horaFechamento * 60 + minutoFechamento;

        const disponivel =
            horarioAtual >= inicio && horarioAtual < fim;

        botao.disabled = !disponivel;

        botao.classList.toggle("fora-horario", !disponivel);

        let aviso = botao.querySelector(".aviso-horario");

        if (!aviso) {
            aviso = document.createElement("span");
            aviso.className = "aviso-horario";
            botao.appendChild(aviso);
        }

        aviso.textContent = disponivel
            ? "Disponível agora"
            : `Disponível das ${horario.abertura} às ${horario.fechamento}`;

    });
}

// 4. SELECIONAR RESTAURANTE

function selecionarRestaurante(id) {

    const botaoSelecionado = [...botoesRestaurantes].find(
    botao => Number(botao.dataset.restaurante) === id
);

if (!botaoSelecionado || botaoSelecionado.disabled) {
    return;
}

    const restaurante = restaurantes.find(item => item.id === id);

    if (!restaurante) {
        console.error("Restaurante não encontrado:", id);
        return;
    }

    restauranteSelecionado = restaurante;

    container.classList.add("modo-leitura");
    telaRestaurantes.classList.add("oculta");
    areaLeitura.classList.remove("oculta");

    subtitulo.textContent =
        `Restaurante selecionado: ${restaurante.nome}`;

    tituloLeitura.textContent = restaurante.nome;

    logoRestauranteSelecionado.src =
        `imagens/restaurante${restaurante.id}.${restaurante.id === 3 ? "png" : "jpeg"}`;

    logoRestauranteSelecionado.alt =
        `Logo ${restaurante.nome}`;

    textoMensagem.textContent =
        `Aproxime sua tag para registrar a retirada no ${restaurante.nome}.`;

    campoNFC.value = "";
    tagRecebida = "";

    console.log("Restaurante escolhido:", restaurante);
}

// 5. VOLTAR PARA A SELEÇÃO

function voltarParaSelecao() {

    restauranteSelecionado = null;
    tagRecebida = "";

    container.classList.remove("modo-leitura");
    telaRestaurantes.classList.remove("oculta");
    areaLeitura.classList.add("oculta");

    subtitulo.textContent =
        "Selecione o restaurante para realizar sua retirada";

    tituloLeitura.textContent = "Aproxime sua tag";

    textoMensagem.textContent =
        "Selecione um restaurante acima para começar.";

    campoNFC.value = "";
}

// 6. EVENTOS DOS RESTAURANTES

botoesRestaurantes.forEach(botao => {

    botao.addEventListener("click", function () {

        const id = Number(this.dataset.restaurante);
        selecionarRestaurante(id);

    });

});

// 7. BOTÃO VOLTAR

botaoVoltar.addEventListener("click", voltarParaSelecao);

// 8. CAPTURA DA TAG NFC

document.addEventListener("keydown", async function(event) {

    if (!restauranteSelecionado || processandoTag) {
        return;
    }

    if (event.key === "F12" || event.ctrlKey || event.altKey) {
        return;
    }

    if (event.key === "Enter") {

        event.preventDefault();

        const tag = tagRecebida.trim();
        tagRecebida = "";

        if (!tag) return;

        processandoTag = true;
        textoMensagem.textContent = "Verificando TAG...";

        try {

            const registro = await comunicarAPI("registrar", tag);

            if (!registro.sucesso) {

                textoMensagem.textContent =
                    registro.mensagem || "Retirada não autorizada.";

            } else {

                const funcionario = registro.funcionario;

                textoMensagem.textContent =
                    `Retirada registrada com sucesso!\n\n` +
                    `Funcionário: ${funcionario.nome}\n` +
                    `CPD: ${funcionario.cpd}\n` +
                    `Restaurante: ${registro.restaurante}`;
            }

        } catch (erro) {

            console.error("Erro ao processar TAG:", erro);

            textoMensagem.textContent =
                "Erro ao processar a retirada. Tente novamente.";
        }

        await new Promise(resolve => setTimeout(resolve, 4000));

        voltarParaSelecao();
        processandoTag = false;

        return;
    }

    if (event.key.length === 1 && /^[0-9]$/.test(event.key)) {
        tagRecebida += event.key;
    }

});

// 9. COMUNICAÇÃO COM A API NFC - JSONP

function comunicarAPI(acao, tag) {

    return new Promise((resolve) => {

        if (!restauranteSelecionado) {
            resolve({
                sucesso: false,
                mensagem: "Nenhum restaurante selecionado."
            });
            return;
        }

        const callback = "nfcCallback";

        const parametros = new URLSearchParams({
            acao: acao,
            tag: tag,
            restaurante: restauranteSelecionado.chave,
            callback: callback
        });

        const script = document.createElement("script");

        window[callback] = function(resposta) {

            resolve(resposta);

            delete window[callback];
            script.remove();
        };

        script.onerror = function() {

            resolve({
                sucesso: false,
                mensagem: "Falha na comunicação com o servidor."
            });

            delete window[callback];
            script.remove();
        };

        script.src = `${API_URL}?${parametros.toString()}`;

        document.body.appendChild(script);
    });
}

// 10. INICIALIZAÇÃO

voltarParaSelecao();

atualizarDisponibilidade();

// Atualiza a disponibilidade a cada 30 segundos
setInterval(atualizarDisponibilidade, 30000);

console.log("Controle de Marmitas Tablet iniciado.");
