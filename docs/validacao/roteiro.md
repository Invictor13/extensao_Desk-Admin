# Roteiro de validação do Desk-Admin

1. Registre a versão, o commit e o SHA-256 do ZIP. Confira o hash com `Get-FileHash -Algorithm SHA256 .\Desk-Admin-0.1.0.zip`.
2. Extraia o ZIP e carregue a pasta em `chrome://extensions`, usando **Modo desenvolvedor → Carregar sem compactação**. Registre a versão do Chrome e do Windows.
3. Use amostras fictícias. Execute os casos do relatório, abra os arquivos baixados e confira o conteúdo. Para compactação, anote bytes antes e depois e o tempo. Calcule a redução com `100 × (1 − bytes finais ÷ bytes originais)`.
4. Com a conexão ativa, abra **Network → All** no DevTools da aba do Desk-Admin e do service worker. Ative **Preserve log**, limpe o registro, recarregue a extensão e repita os fluxos. Se houver HTTP(S) externo, registre domínio, iniciador e se algum conteúdo da amostra foi enviado. URLs locais da extensão e `blob:` não são requisições a servidores externos.
5. Desconecte a rede, reabra o Desk-Admin e repita as importações e exportações. Registre quais fluxos funcionaram offline.

Use **Aprovado**, **Falhou**, **Pendente** ou **Indisponível**. Identifique o codec quando a opção estiver indisponível. Em caso de falha, registre os passos para reproduzir e o erro observado.

Versione os resultados resumidos. Guarde HARs, capturas brutas e arquivos baixados em `evidencias-locais/`, ignorada pelo Git. Use dados fictícios também nas capturas destinadas à loja.
