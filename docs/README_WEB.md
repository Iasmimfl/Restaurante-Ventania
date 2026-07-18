# Sistema Web para Gerenciamento de Restaurante

Sistema web desenvolvido como projeto integrador das disciplinas de **Banco de Dados** e **Programação para Internet I**, com o objetivo de informatizar o gerenciamento de um restaurante, permitindo o controle de clientes, funcionários, mesas, pedidos, pratos, estoque, despesas, pagamentos e relatórios gerenciais.

O sistema foi desenvolvido utilizando **HTML, CSS, JavaScript, PHP e MySQL**, seguindo uma arquitetura em camadas, separando a interface do usuário, a lógica de negócio e o banco de dados.

---

## Desenvolvedora

**Iasmim Ferreira de Lima**

Curso: Análise e Desenvolvimento de Sistemas

Instituição: Instituto Federal do Piauí (IFPI)

Disciplinas:
- Banco de Dados
- Programação para Internet I

---

# Objetivo do Sistema

O sistema tem como finalidade auxiliar na administração de um restaurante, oferecendo funcionalidades para:

- Controle de clientes;
- Controle de funcionários;
- Cadastro e gerenciamento de pratos;
- Controle de estoque;
- Gerenciamento de mesas;
- Abertura e fechamento de pedidos;
- Registro de pagamentos;
- Controle financeiro;
- Emissão de relatórios gerenciais.

---

# Tecnologias Utilizadas

- HTML5
- CSS3
- JavaScript
- PHP 8+
- MySQL
- PDO (PHP Data Objects)
- XAMPP
- MySQL Workbench

---

# Banco de Dados

O sistema utiliza o banco de dados **MySQL**, desenvolvido e administrado através do **MySQL Workbench**.

O banco contém toda a estrutura necessária para o funcionamento do restaurante, sendo composto pelas seguintes tabelas:

- Cliente
- Funcionário
- Mesa
- Prato
- Pedido
- Item_Pedido
- Despesa

Os relacionamentos foram implementados utilizando chaves primárias e estrangeiras, garantindo a integridade referencial entre as tabelas.

---

# Como executar o projeto

## 1. Criar o banco

Abra o **MySQL Workbench** ou o **phpMyAdmin** e execute o script SQL localizado na pasta:

```
database/
```

O script criará automaticamente:

- Banco Restaurante
- Todas as tabelas
- Relacionamentos
- Dados iniciais para testes

---

## 2. Configurar o banco

No arquivo

```
backend/db.php
```

configure os dados de conexão:

```php
$pdo = new PDO(
    "mysql:host=localhost;dbname=restaurante;charset=utf8mb4",
    "root",
    ""
);
```

Caso utilize outro usuário ou senha, altere essas informações.

---

## 3. Executar o servidor PHP

No terminal execute:

```bash
php -S localhost:8000 -t public
```

Depois acesse:

Administrador

```
http://localhost:8000/admin.php
```

Funcionário

```
http://localhost:8000/funcionario.php
```

---

# Estrutura do Projeto

```
backend/
│
├── api.php
├── auth.php
├── config.php
└── db.php

database/
│
└── restaurante.sql

public/
│
├── admin.php
├── funcionario.php
├── login.php
├── logout.php
│
└── assets/
    ├── css/
    ├── js/
    └── images/
```

---

# Organização do Sistema

O projeto foi dividido em três camadas principais.

### Camada de Apresentação

Localizada na pasta **public**, contém todas as páginas acessadas pelo usuário, além dos arquivos CSS, JavaScript e imagens responsáveis pela interface gráfica.

### Camada de Lógica

Localizada na pasta **backend**, concentra toda a lógica do sistema.

- **config.php** — configurações gerais do sistema;
- **db.php** — conexão com o banco MySQL utilizando PDO;
- **auth.php** — autenticação, login, logout e controle de permissões;
- **api.php** — processamento das requisições, regras de negócio e comunicação com o banco de dados.

### Camada de Dados

Localizada na pasta **database**, contém o script SQL responsável pela criação do banco de dados, tabelas, relacionamentos e dados iniciais do sistema.

---

# Funcionalidades Implementadas

## Administrador

- Login seguro
- Cadastro de clientes
- Cadastro de funcionários
- Cadastro de pratos
- Controle de estoque
- Controle de mesas
- Gerenciamento de pedidos
- Controle financeiro
- Cadastro de despesas
- Relatórios gerenciais
- Consultas por período
- Alteração e exclusão de registros

## Funcionário

- Login
- Abrir pedidos
- Selecionar cliente
- Atendimento sem cadastro de cliente
- Selecionar mesa
- Selecionar funcionário responsável
- Adicionar pratos ao pedido
- Atualização automática do estoque
- Finalização de pedidos
- Pagamento em:
  - PIX
  - Dinheiro
  - Cartão de Crédito
  - Cartão de Débito
- Consulta de mesas
- Consulta de pedidos em aberto

---

# Regras de Negócio

- Não é permitido vender produtos sem estoque.
- Todo pedido pertence a uma mesa.
- O funcionário responsável deve ser registrado no pedido.
- O estoque é atualizado automaticamente após cada venda.
- O pagamento registra a forma utilizada.
- Apenas pedidos pagos podem ser finalizados.
- O administrador possui acesso completo ao sistema.
- O funcionário possui acesso apenas às funcionalidades operacionais.

---

# Arquitetura

O sistema utiliza arquitetura em camadas.

Fluxo de funcionamento:

```
Usuário
↓
Interface (HTML/CSS/JavaScript)
↓
API (PHP)
↓
PDO
↓
MySQL
↓
Resposta em JSON
↓
Atualização da interface
```

---

# Autora

**Iasmim Ferreira de Lima**

Projeto desenvolvido para fins acadêmicos como requisito avaliativo das disciplinas de **Banco de Dados** e **Programação para Internet I**, do curso de **Análise e Desenvolvimento de Sistemas** do **Instituto Federal do Piauí (IFPI)**.