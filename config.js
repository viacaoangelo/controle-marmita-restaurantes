
/*
 * CONFIGURAÇÕES DO SISTEMA
 * Contém as informações gerais, conexão com o Apps Script,
 * configurações do leitor NFC e TAGs dos restaurantes.
 */

const CONFIG = {

    // Informações gerais do sistema
    sistema: {
        nome: "Controle de Marmitas",
        empresa: "Viação Santo Ângelo"
    },

    // Endereço do Apps Script responsável pelas consultas
    api: {
        url: "https://script.google.com/macros/s/AKfycbwWBHs4S87SQTa7srv-GBK7tsAooiQCUo_Yto_2gejLpzXvSj31AhrpbkdM0pbTeTOr/exec"
    },

    // Configurações do leitor NFC
    leitura: {
        tempoLimpeza: 1000,
        teclaFinalizacao: "Enter"
    },

    // TAGs autorizadas para abrir as telas dos restaurantes
    restaurantes: {

        "0719597737": {
            id: "jacomite",
            nome: "Jacomite",
            ativo: true,
            tela: "telaJacomite"
        },

        "0717162985": {
            id: "gottardis",
            nome: "Gottardis",
            ativo: true,
            tela: "telaGottardis"
        }

    }

};


// Aguarda o carregamento completo da página
document.addEventListener("DOMContentLoaded", () => {

    // Referências às telas principais
    const telaInicial = document.getElementById("telaInicial");
    const telaJacomite = document.getElementById("telaJacomite");
    const telaGottardis = document.getElementById("telaGottardis");
    const status = document.getElementById("status");

    // Variáveis de controle do leitor NFC
    let leitura = "";
    let temporizador = null;
    let temporizadorRetorno = null;

    // Identifica qual restaurante está com a sessão aberta
    let sessaoAtiva = null;
    let tagAtual = "";

    // Controle das consultas ao Apps Script
    let scriptConsulta = null;
    let temporizadorConsulta = null;

    // Identifica se existe uma consulta em andamento
    let consultaEmAndamento = false;

    /*
     * ABRIR RESTAURANTE
     * Exibe a tela correspondente à TAG do restaurante.
     */
    function abrirRestaurante(restaurante) {

        // Impede abrir outra sessão enquanto uma estiver ativa
        if (sessaoAtiva !== null) {
            console.warn("Já existe uma sessão ativa.");
            return;
        }

        // Registra a sessão atual
        sessaoAtiva = restaurante.id;

        // Esconde as demais telas
        telaInicial.hidden = true;
        telaJacomite.hidden = true;
        telaGottardis.hidden = true;

        // Exibe a tela do restaurante identificado
        document.getElementById(restaurante.tela).hidden = false;

        // Monta o identificador dos elementos da tela
        const sufixo =
            restaurante.id.charAt(0).toUpperCase() +
            restaurante.id.slice(1);

        // Limpa os dados exibidos anteriormente
        document.getElementById(
            "funcionarioNome" + sufixo
        ).textContent = "Aguardando identificação";

        document.getElementById(
            "funcionarioSituacao" + sufixo
        ).textContent =
            "Aproxime sua TAG de identificação para consultar seus dados.";

        // Atualiza os elementos do cabeçalho
        document.getElementById("systemStatus").hidden = true;
        document.getElementById("btnSair").hidden = false;

        console.log("Sessão iniciada:", restaurante.nome);
    }


    /*
     * ENCERRAR SESSÃO
     * Finaliza o atendimento do restaurante e retorna à tela inicial.
     */
    window.encerrarSessao = function () {

        console.log("Encerrando sessão:", sessaoAtiva);

        // Encerra a sessão atual
        sessaoAtiva = null;
        tagAtual = "";

        // Limpa qualquer leitura incompleta
        leitura = "";

        clearTimeout(temporizador);
        clearTimeout(temporizadorConsulta);

        // Cancela uma consulta pendente, se existir
        if (scriptConsulta) {
            scriptConsulta.remove();
            scriptConsulta = null;
        }

        // Libera o controle de consulta
        consultaEmAndamento = false;

        // Esconde as telas dos restaurantes
        telaJacomite.hidden = true;
        telaGottardis.hidden = true;

        // Retorna à tela inicial
        telaInicial.hidden = false;

        // Restaura o cabeçalho
        document.getElementById("btnSair").hidden = true;
        document.getElementById("systemStatus").hidden = false;

        // Atualiza a mensagem da tela inicial
        status.textContent =
            "Aproxime a TAG de identificação do restaurante";
    };


    

/*
 * ATUALIZAR CARTÃO
 * Exibe os dados do funcionário e aplica
 * o indicador visual conforme sua situação.
 */

function atualizarCartao(resposta) {

    // Não atualiza a tela se a sessão já foi encerrada
    if (!sessaoAtiva) return;

    // Identifica os elementos da tela atual
    const sufixo =
        sessaoAtiva.charAt(0).toUpperCase() +
        sessaoAtiva.slice(1);

    const nomeElemento = document.getElementById(
        "funcionarioNome" + sufixo
    );

    const situacaoElemento = document.getElementById(
        "funcionarioSituacao" + sufixo
    );

    // Remove indicadores de consultas anteriores
    nomeElemento.classList.remove(
        "funcionario-ativo",
        "funcionario-inativo"
    );

    situacaoElemento.classList.remove(
        "funcionario-status-ativo",
        "funcionario-status-inativo",
        "funcionario-status-alerta",
        "funcionario-status-processando",
        "funcionario-status-registrado"
    );

    // Verifica se ocorreu algum erro na consulta
    if (!resposta || !resposta.sucesso) {

        nomeElemento.textContent = "Erro na consulta";

        situacaoElemento.textContent =
            "Não foi possível consultar os dados. Tente novamente.";

        situacaoElemento.classList.add(
            "funcionario-status-alerta"
        );

        return;
    }

    // Verifica se a TAG existe no cadastro
    if (!resposta.encontrado || !resposta.funcionario) {

        nomeElemento.textContent = "Funcionário não encontrado";

        situacaoElemento.textContent =
            "TAG não localizada no cadastro.";

        situacaoElemento.classList.add(
            "funcionario-status-alerta"
        );

        return;
    }

    // Recupera os dados do funcionário
    const funcionario = resposta.funcionario;

    const nome = funcionario.nome || "Nome não informado";

    const situacao = (funcionario.situacao || "")
        .trim()
        .toUpperCase();

    // Exibe o nome do funcionário
    nomeElemento.textContent = nome;

    // Funcionário inativo
    if (situacao !== "ATIVO") {

        nomeElemento.classList.add("funcionario-inativo");

        situacaoElemento.textContent =
            "Funcionário inativo — Não autorizado.";

        situacaoElemento.classList.add(
            "funcionario-status-inativo"
        );

        console.warn("Funcionário inativo:", nome);

        return;
    }

    // Funcionário ativo
    nomeElemento.classList.add("funcionario-ativo");

    // Recupera a validação global de consumo
    const consumo = resposta.consumo;

    // Caso a consulta de consumo não tenha retornado
    if (!consumo) {

        situacaoElemento.textContent =
            "Funcionário ativo. Validação de consumo indisponível.";

        situacaoElemento.classList.add(
            "funcionario-status-alerta"
        );

        return;
    }

    // Funcionário ativo, mas bloqueado por consumo recente
    if (consumo.bloqueado) {

        const liberacao = consumo.liberacao
            ? new Date(consumo.liberacao).toLocaleString(
                "pt-BR",
                {
                    timeZone: "America/Sao_Paulo",
                    dateStyle: "short",
                    timeStyle: "medium"
                }
            )
            : "horário não disponível";

        situacaoElemento.textContent =
            "Retirada bloqueada. Liberação em " + liberacao + ".";

        situacaoElemento.classList.add(
            "funcionario-status-alerta"
        );

        console.warn(
            "Retirada bloqueada para:",
            nome,
            "Liberação:",
            liberacao
        );

        return;
    }

    // Funcionário ativo e liberado para retirada
    situacaoElemento.textContent =
        "Funcionário ativo — Retirada liberada.";

    situacaoElemento.classList.add(
        "funcionario-status-ativo"
    );

    console.log(
        "Funcionário ativo e liberado:",
        nome
    );
}


function programarRetornoCartao() {

    clearTimeout(temporizadorRetorno);

    temporizadorRetorno = setTimeout(() => {

        // Não altera a tela se o restaurante foi fechado
        if (!sessaoAtiva) return;

        const sufixo =
            sessaoAtiva.charAt(0).toUpperCase() +
            sessaoAtiva.slice(1);

        const nomeElemento = document.getElementById(
            "funcionarioNome" + sufixo
        );

        const situacaoElemento = document.getElementById(
            "funcionarioSituacao" + sufixo
        );

        // Restaura o card inicial
        nomeElemento.textContent = "Aguardando identificação";

        situacaoElemento.textContent =
            "Aproxime sua TAG de identificação para consultar seus dados.";

        // Remove as cores e indicadores do último funcionário
        nomeElemento.classList.remove(
            "funcionario-ativo",
            "funcionario-inativo"
        );

        situacaoElemento.classList.remove(
            "funcionario-status-ativo",
            "funcionario-status-inativo",
            "funcionario-status-alerta"
        );

        temporizadorRetorno = null;

    }, 4000);
}


    /*
     * RECEBER RESPOSTA
     * Função chamada pelo Apps Script através do JSONP.
     */
 

window.receberFuncionario = async function (resposta) {

    clearTimeout(temporizadorConsulta);
    temporizadorConsulta = null;

    if (scriptConsulta) {
        scriptConsulta.remove();
        scriptConsulta = null;
    }

    atualizarCartao(resposta);

    if (
        resposta &&
        resposta.sucesso &&
        resposta.encontrado &&
        resposta.funcionario &&
        String(resposta.funcionario.situacao || "").trim().toUpperCase() === "ATIVO" &&
        resposta.consumo &&
        !resposta.consumo.bloqueado
    ) {

        try {

            const sufixo =
                sessaoAtiva.charAt(0).toUpperCase() +
                sessaoAtiva.slice(1);

            const situacaoElemento = document.getElementById(
                "funcionarioSituacao" + sufixo
            );

            situacaoElemento.textContent =
                "Registrando retirada... Aguarde.";

            situacaoElemento.classList.remove(
                "funcionario-status-ativo",
                "funcionario-status-alerta",
                "funcionario-status-registrado"
            );

            situacaoElemento.classList.add(
                "funcionario-status-processando"
            );

            // Registra o consumo usando a TAG lida pelo NFC
            const resultado = await registrarConsumoAPI(
                tagAtual,
                sessaoAtiva
            );

if (resultado.sucesso) {

    situacaoElemento.textContent =
        "Retirada registrada com sucesso!";

    situacaoElemento.classList.remove(
        "funcionario-status-alerta",
        "funcionario-status-processando",
        "funcionario-status-ativo"
    );

        situacaoElemento.classList.add(
            "funcionario-status-registrado"
    );

        } else {

        situacaoElemento.textContent =
            resultado.mensagem ||
            "Não foi possível registrar a retirada.";

        situacaoElemento.classList.remove(
            "funcionario-status-processando"
    );

        situacaoElemento.classList.add(
            "funcionario-status-alerta"
        );
    }

        } catch (erro) {

            console.error("Erro ao registrar consumo:", erro);

            if (sessaoAtiva) {
                const sufixo =
                    sessaoAtiva.charAt(0).toUpperCase() +
                    sessaoAtiva.slice(1);

                const situacaoElemento = document.getElementById(
                    "funcionarioSituacao" + sufixo
                );

                situacaoElemento.textContent =
                    "Erro na comunicação ao registrar a retirada.";

                situacaoElemento.classList.add(
                    "funcionario-status-alerta"
                );
            }
        }
    }

    consultaEmAndamento = false;

    programarRetornoCartao();

    console.log("Leitor pronto para a próxima TAG.");
};
    /*
     * CONSULTAR FUNCIONÁRIO
     * Envia a TAG ao Apps Script e recebe nome e situação.
     */
    

function consultarFuncionario(tag) {

    // Só permite consultas dentro de uma sessão ativa
    if (!sessaoAtiva) return;

    // Evita iniciar duas consultas simultaneamente
    if (consultaEmAndamento) {
        console.warn("Consulta anterior ainda em andamento.");
        return;
    }

    // Cancela o retorno anterior ao card
    clearTimeout(temporizadorRetorno);
    temporizadorRetorno = null;

    // Bloqueia novas consultas e armazena a TAG lida
    consultaEmAndamento = true;
    tagAtual = String(tag || "").trim();

    // Identifica os elementos da tela atual
    const sufixo =
        sessaoAtiva.charAt(0).toUpperCase() +
        sessaoAtiva.slice(1);

    const nomeElemento = document.getElementById(
        "funcionarioNome" + sufixo
    );

    const situacaoElemento = document.getElementById(
        "funcionarioSituacao" + sufixo
    );

    // Informa que a consulta está sendo realizada
    nomeElemento.textContent = "Consultando...";
    situacaoElemento.textContent = "Aguarde um instante.";

    // Monta o endereço da consulta
    const url =
        CONFIG.api.url +
        "?acao=buscarFuncionario" +
        "&tag=" + encodeURIComponent(tagAtual) +
        "&callback=receberFuncionario";

    // Cria o script que receberá a resposta JSONP
    scriptConsulta = document.createElement("script");
    scriptConsulta.src = url;

    // Trata erros de carregamento do Apps Script
    scriptConsulta.onerror = function () {

        if (!consultaEmAndamento) return;

        clearTimeout(temporizadorConsulta);
        temporizadorConsulta = null;

        if (scriptConsulta) {
            scriptConsulta.remove();
            scriptConsulta = null;
        }

        atualizarCartao({
            sucesso: false
        });

        consultaEmAndamento = false;
        tagAtual = "";

        programarRetornoCartao();

        console.error("Erro ao consultar funcionário.");
    };

    // Adiciona o script à página
    document.body.appendChild(scriptConsulta);

    // Tempo limite de 10 segundos para a consulta
    temporizadorConsulta = setTimeout(() => {

        if (!consultaEmAndamento) return;

        if (scriptConsulta) {
            scriptConsulta.remove();
            scriptConsulta = null;
        }

        temporizadorConsulta = null;

        atualizarCartao({
            sucesso: false
        });

        consultaEmAndamento = false;
        tagAtual = "";

        programarRetornoCartao();

        console.warn("Tempo limite da consulta atingido.");

    }, 10000);
}




    // Disponibiliza a função para testes pelo console do navegador
    window.consultarFuncionario = consultarFuncionario;


    /*
     * LEITURA NFC
     * O leitor USB envia os números da TAG como se fossem digitados
     * no teclado e finaliza a leitura com a tecla Enter.
     */
    document.addEventListener("keydown", (event) => {

        // Verifica se a leitura foi finalizada
        if (event.key === CONFIG.leitura.teclaFinalizacao) {

            // Cancela o temporizador de limpeza
            clearTimeout(temporizador);

            // Recupera a TAG completa
            const tag = leitura.trim();

            // Limpa o conteúdo para a próxima leitura
            leitura = "";

            // Ignora leituras vazias
            if (!tag) return;

            /*
             * SESSÃO ATIVA
             * Se um restaurante já estiver aberto,
             * a TAG recebida será considerada de funcionário.
             */
            if (sessaoAtiva !== null) {

                consultarFuncionario(tag);

                return;
            }

            /*
             * SEM SESSÃO
             * Verifica se a TAG pertence a um restaurante autorizado.
             */
            const restaurante = CONFIG.restaurantes[tag];

            // Bloqueia TAGs desconhecidas ou desativadas
            if (!restaurante || !restaurante.ativo) {

                status.textContent =
                    "TAG não reconhecida ou acesso desativado.";

                console.warn("TAG não autorizada:", tag);

                return;
            }

            // Abre a tela do restaurante identificado
            abrirRestaurante(restaurante);

            return;
        }


        /*
         * ARMAZENAR NÚMEROS
         * Captura os dígitos enviados pelo leitor NFC.
         */
        if (/^[0-9]$/.test(event.key)) {

            // Acrescenta o número à TAG em leitura
            leitura += event.key;

            // Reinicia o temporizador de limpeza
            clearTimeout(temporizador);

            // Descarta leituras incompletas após o intervalo definido
            temporizador = setTimeout(() => {

                leitura = "";

            }, CONFIG.leitura.tempoLimpeza);
        }

    });

});
// NOVA FUNÇÃO — REGISTRO DE CONSUMO
async function registrarConsumoAPI(tag, restaurante) {

    const resposta = await fetch(CONFIG.api.url, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=UTF-8"
        },
        body: JSON.stringify({
            tag: tag,
            restaurante: restaurante.toUpperCase()
        })
    });

    if (!resposta.ok) {
        throw new Error("Falha na comunicação com o servidor.");
    }

    return await resposta.json();
}
