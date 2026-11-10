# Template de Especificação Funcional — OKAMI

- **Classe Epistêmica do Template:** `DERIVED_DOC` (Quando preenchido e homologado por Victor, o documento resultante assume `APPROVED_DECISION`)
- **Domínio:** `.antigravity/templates/`
- **Fonte Normativa:** [01-okami-product.md](../agents/01-okami-product.md#L10-L29)

---

```markdown
# Especificação Funcional — [PRXX: Título da Funcionalidade]

- **Status Epistêmico:** `HYPOTHESIS_OR_PROPOSAL` (Muda para `APPROVED_DECISION` após Etapa 9 — Autorização de Victor)
- **Coordenador:** OKAMI
- **Agentes Consultados:** VISIO, CODIUM, LEX, REX (`READ-ONLY`)

## 1. Problema Real e Justificativa
- **Dor na rotina administrativa:** [Descrever o atrito real enfrentado pelo usuário]
- **Ganho prático esperado:** [Descrever o valor direto e mensurável]

## 2. Perfil do Usuário e Cenário de Uso
- **Quem executa:** [Ex.: Analista administrativo / financeiro / RH / recepção]
- **Momento da rotina:** [Ex.: Conferência e preparação local de lote documental]

## 3. Fluxo Operacional e Meta de Cliques
1. [Passo 1]
2. [Passo 2]
- **Contagem máxima de cliques/etapas:** [N cliques]
- **4 Estados de Interface no Side Panel (VISIO):**
  - *Empty State:* [Descrição]
  - *Loading / Processing State:* [Descrição]
  - *Success / Ready State:* [Descrição]
  - *Error / Recovery State:* [Descrição]

## 4. Formatos de Entrada e Saída
- **Entrada aceita:** [MIME types, extensões, codificações]
- **Saída gerada:** [Formato exato, integridade preservada]

## 5. Limites de Tamanho, Memória e Desempenho (CODIUM)
- **Limite de payload:** [Ex.: até X MB]
- **Proteção da thread principal e memória:** [Workers, chunks, revogação de Blob URLs / Canvas]

## 6. Comportamento em Falhas, Segurança e Privacidade (LEX)
- **Tratamento de exceções:** [Arquivos corrompidos, criptografados/com senha, limites excedidos]
- **Ciclo de descarte local (LGPD):** [Garantia de 0 tráfego externo e descarte de memória pós-operação]

## 7. Resultado Esperado
- [Descrição exata do artefato final entregue ao usuário]

---

## 8. Critérios Objetivos de Aceite (Checklist Obrigatória do OKAMI)
- [ ] **Validação do Resultado:** O artefato de saída gerado atende exatamente ao formato, integridade e especificação esperada.
- [ ] **Eficiência de Cliques e Etapas:** O fluxo operacional é concluído dentro da contagem máxima de cliques e etapas estipulada.
- [ ] **Limites Operacionais & Carga:** A funcionalidade opera estritamente dentro dos limites definidos de tamanho de arquivo (payload) e tempo de resposta, sem congelamento de interface.
- [ ] **Resiliência e Recuperação:** Cenários de erro (arquivos corrompidos, tipos inválidos, senhas, cancelamentos) disparam mensagens claras de recuperação, sem falhas silenciosas.
- [ ] **Privacidade e Descarte de Dados:** Auditoria com o LEX confirmando que nenhum byte transitou para fora do dispositivo e que dados temporários tiveram descarte seguro.
- [ ] **Ergonomia e Responsividade no Side Panel:** Homologação com o VISIO atestando legibilidade, adaptação a diferentes larguras e presença dos 4 estados de tela (*empty, loading, success, error*).
- [ ] **Estabilidade Técnica:** Parecer do CODIUM confirmando liberação de memória, ausência de leaks e conformidade irrestrita com o Manifest V3.
```

