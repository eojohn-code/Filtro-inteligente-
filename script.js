// =========================================
// Elementos da DOM
// =========================================
const tempValue = document.getElementById('temp-value');
const tempStatusDot = document.getElementById('temp-status-dot');
const tempStatusText = document.getElementById('temp-status-text');

const tank1Value = document.getElementById('tank1-value');
const tank1Bar = document.getElementById('tank1-bar');

const tank2Value = document.getElementById('tank2-value');
const tank2Bar = document.getElementById('tank2-bar');

const valveIcon = document.getElementById('valve-icon');
const valveStatus = document.getElementById('valve-status');

const peltierIcon = document.getElementById('peltier-icon');
const peltierStatus = document.getElementById('peltier-status');

const alarmBanner = document.getElementById('alarm-banner');
const mqttStatusDiv = document.getElementById('mqtt-status');

// =========================================
// Configurações do MQTT (HiveMQ)
// =========================================
const MQTT_BROKER = "broker.hivemq.com";
const MQTT_PORT = 8000; // Porta para WebSockets
// Gera um ID aleatório para o cliente web
const clientID = "WebDashboard-" + Math.floor(Math.random() * 10000);
const MQTT_TOPIC = "projeto/bebedouro/dados";

// Inicializa o cliente Paho MQTT
const mqttClient = new Paho.MQTT.Client(MQTT_BROKER, MQTT_PORT, clientID);

// Define as funções de callback
mqttClient.onConnectionLost = onConnectionLost;
mqttClient.onMessageArrived = onMessageArrived;

// Opções de conexão
const mqttOptions = {
    timeout: 3,
    onSuccess: onConnect,
    onFailure: onFailure
};

// Tenta conectar ao iniciar a página
connectMQTT();

function connectMQTT() {
    mqttStatusDiv.innerHTML = "🔄 Conectando ao HiveMQ...";
    mqttStatusDiv.style.color = "#FFD700"; // Amarelo
    console.log("Tentando conectar ao broker MQTT...");
    mqttClient.connect(mqttOptions);
}

function onConnect() {
    console.log("Conectado ao MQTT!");
    mqttStatusDiv.innerHTML = "✅ Conectado em Tempo Real (HiveMQ)";
    mqttStatusDiv.style.color = "#00FF7F"; // Verde
    
    // Assina o tópico de dados do ESP32
    mqttClient.subscribe(MQTT_TOPIC);
}

function onFailure(responseObject) {
    console.log("Falha na conexão: " + responseObject.errorMessage);
    mqttStatusDiv.innerHTML = "❌ Falha ao conectar. Tentando novamente...";
    mqttStatusDiv.style.color = "#FF4500"; // Vermelho
    setTimeout(connectMQTT, 5000);
}

function onConnectionLost(responseObject) {
    if (responseObject.errorCode !== 0) {
        console.log("Conexão MQTT perdida: " + responseObject.errorMessage);
        mqttStatusDiv.innerHTML = "⚠️ Conexão Perdida. Reconectando...";
        mqttStatusDiv.style.color = "#FFD700";
        setTimeout(connectMQTT, 3000);
    }
}

// =========================================
// Processamento dos Dados Recebidos
// =========================================
function onMessageArrived(message) {
    console.log("Mensagem recebida: " + message.payloadString);
    try {
        // O ESP32 deve enviar uma string em formato JSON
        const data = JSON.parse(message.payloadString);
        atualizarDashboard(data);
    } catch (e) {
        console.error("Erro ao analisar JSON: ", e);
    }
}

// =========================================
// Atualização da Interface (DOM)
// =========================================
function atualizarDashboard(data) {
    // 1. Atualizar Temperatura
    const t = data.temperatura;
    tempValue.innerHTML = `${t.toFixed(1)}<span>°C</span>`;
    
    if (t < 20) {
        tempStatusDot.style.background = '#00e5ff'; // Frio
        tempStatusDot.style.boxShadow = '0 0 10px #00e5ff';
        tempStatusText.innerText = 'Muito Frio';
    } else if (t >= 20 && t <= 26) {
        tempStatusDot.style.background = '#00ff88'; // Ideal
        tempStatusDot.style.boxShadow = '0 0 10px #00ff88';
        tempStatusText.innerText = 'Ideal';
    } else {
        tempStatusDot.style.background = '#ff3366'; // Quente
        tempStatusDot.style.boxShadow = '0 0 10px #ff3366';
        tempStatusText.innerText = 'Quente';
    }

    // 2. Atualizar Nível Bebedouro (Tanque 1)
    let n1 = data.nivel_tanque1;
    // O sensor lê a distância (profundidade da água para o sensor). 
    // Para virar porcentagem, precisamos de uma regra matemática.
    // Vamos supor que a altura do tanque vazio seja 40cm, e cheio seja 5cm.
    // Como você usa distância "corrigida", vou apenas mostrar o valor se for > 100
    // O ideal seria fazer a conversão baseada nas dimensões da sua caixa.
    // Vou exibir os centímetros diretamente por segurança, mas no formato da barra vou estimar.
    
    // Supondo que 30cm seja vazio (0%) e 5cm seja cheio (100%)
    let porcentagemT1 = mapRange(n1, 30, 5, 0, 100); 
    porcentagemT1 = Math.max(0, Math.min(100, Math.round(porcentagemT1))); // Trava entre 0 e 100
    
    tank1Value.innerHTML = `${porcentagemT1}<span>%</span>`;
    tank1Bar.style.width = `${porcentagemT1}%`;
    tank1Bar.style.background = getGradientForLevel(porcentagemT1);

    // 3. Atualizar Nível Caixa d'Água (Tanque 2)
    let n2 = data.nivel_tanque2;
    // Mesma lógica de porcentagem, supondo que 100cm é vazio e 10cm é cheio.
    // Altere os valores 100 e 10 abaixo para refletir a altura real da sua caixa d'água principal!
    let porcentagemT2 = mapRange(n2, 100, 10, 0, 100);
    porcentagemT2 = Math.max(0, Math.min(100, Math.round(porcentagemT2)));
    
    tank2Value.innerHTML = `${porcentagemT2}<span>%</span>`;
    tank2Bar.style.width = `${porcentagemT2}%`;
    tank2Bar.style.background = getGradientForLevel(porcentagemT2);

    // 4. Atualizar Atuadores
    if (data.valvula) {
        valveIcon.innerText = '🟢';
        valveStatus.innerText = 'ABERTA';
        valveStatus.style.color = '#00ff88';
    } else {
        valveIcon.innerText = '🔴';
        valveStatus.innerText = 'FECHADA';
        valveStatus.style.color = '#a0a0a0';
    }

    if (data.peltier > 0) {
        peltierIcon.innerText = '🔵';
        peltierStatus.innerText = `LIGADO (${data.peltier}%)`;
        peltierStatus.style.color = '#00e5ff';
        peltierIcon.style.animation = 'pulse 1s infinite alternate';
    } else {
        peltierIcon.innerText = '⚪';
        peltierStatus.innerText = 'DESLIGADO';
        peltierStatus.style.color = '#a0a0a0';
        peltierIcon.style.animation = 'none';
    }

    // 5. Tratamento de Erros/Alarmes
    // Se algum nível retornar valor negativo (função de erro no código C++)
    if (n1 < 0 || n2 < 0) {
        alarmBanner.classList.remove('hidden');
    } else {
        alarmBanner.classList.add('hidden');
    }
}

// Função utilitária para converter as cores da barra
function getGradientForLevel(level) {
    if (level <= 20) {
        return 'linear-gradient(90deg, #ff3366, #ff6633)'; // Vermelho/Laranja (Crítico)
    } else if (level <= 50) {
        return 'linear-gradient(90deg, #ffd700, #ff8c00)'; // Amarelo/Laranja (Atenção)
    } else {
        return 'linear-gradient(90deg, #00c6ff, #0072ff)'; // Azul (Ok)
    }
}

// Função utilitária para mapear valores (como a função map() do Arduino)
function mapRange(value, in_min, in_max, out_min, out_max) {
    return (value - in_min) * (out_max - out_min) / (in_max - in_min) + out_min;
}
