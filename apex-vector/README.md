# Apex Vector

Simulador 3D autoral de direção e manobras aéreas em uma arena costeira futurista.

## Rodar localmente

O projeto é estático. Sirva a pasta `dist` com qualquer servidor HTTP:

```powershell
npx serve dist
```

Depois, abra o endereço local exibido no terminal.

## Controles

- `W` / `S`: acelerar e frear
- `A` / `D`: direção no solo e rotação no ar
- `Espaço`: propulsão vertical
- `Shift`: impulso traseiro
- `C`: trocar câmera
- `R`: reiniciar

## Originalidade

Todo o código, a interface, o veículo, a arena, a identidade “Apex Vector” e os elementos visuais foram criados do zero para este projeto. A referência informada pelo usuário foi usada apenas para identificar o gênero e os pilares de interação (direção livre, propulsão e manobras em rampa).

Não há modelos, texturas, áudio, textos, marcas ou código-fonte copiados do projeto de referência. O veículo é fictício e não usa logotipos de montadoras.

## Dependência

O jogo carrega Three.js 0.160.0 pelo jsDelivr. Todo o restante é produzido proceduralmente no navegador, inclusive o áudio.
