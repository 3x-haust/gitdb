export type ProofFile = { path: string; status: "A" | "M"; body: string };
export type ProofCommit = { call: string; message: string; files: ProofFile[] };

export const proof: { plain: ProofCommit[]; enc: ProofCommit[] } = {
  "plain": [
    {
      "call": "todos.insert({ id: \"t1\", title: \"Ship it\", done: false })",
      "message": "gitdb sync plaintext batch 2",
      "files": [
        {
          "path": "gitdb/v1/manifest.json",
          "status": "M",
          "body": "\"sequence\": 2"
        },
        {
          "path": "gitdb/v1/log/00000000000000000002.json",
          "status": "A",
          "body": "INSERT INTO todos (done, id, title) VALUES (FALSE, 't1', 'Ship it')"
        }
      ]
    },
    {
      "call": "todos.upsert({ id: \"t1\", title: \"Ship it\", done: true })",
      "message": "gitdb sync plaintext batch 4",
      "files": [
        {
          "path": "gitdb/v1/manifest.json",
          "status": "M",
          "body": "\"sequence\": 4"
        },
        {
          "path": "gitdb/v1/log/00000000000000000003.json",
          "status": "A",
          "body": "DELETE FROM todos WHERE id = 't1'"
        },
        {
          "path": "gitdb/v1/log/00000000000000000004.json",
          "status": "A",
          "body": "INSERT INTO todos (done, id, title) VALUES (TRUE, 't1', 'Ship it')"
        }
      ]
    },
    {
      "call": "todos.deleteWhere({ done: true })",
      "message": "gitdb sync plaintext batch 5",
      "files": [
        {
          "path": "gitdb/v1/manifest.json",
          "status": "M",
          "body": "\"sequence\": 5"
        },
        {
          "path": "gitdb/v1/log/00000000000000000005.json",
          "status": "A",
          "body": "DELETE FROM todos WHERE done = TRUE"
        }
      ]
    }
  ],
  "enc": [
    {
      "call": "todos.insert({ id: \"t1\", title: \"Ship it\", done: false })",
      "message": "gitdb sync encrypted batch 2",
      "files": [
        {
          "path": "gitdb/v1/manifest.enc",
          "status": "M",
          "body": "8RBFi_1dVoeqQZypgeU3RQicyUi1ygRWMEf1HzAh-CZxSO00Bu0bNU59w1KhV5CGdDj4lnt-BdDHQgwLelGtQQPqe-J6oqJgadMrkXvTGoCjrsIEFwhlXFL_zVTtxRCBGprZZdptSqgOygc0YEPTcxsShyzDM8UoGXqf9EatEJoQBRV4Bl5g6iN0JKdqT67T1g9-rJN2oKj-PUZhmAiKcCJpWDGK7kvpUnyt2VpxzYQYEfDzoIqBMF5ORh0duG9p8JBbUUJyNEogPmZI1U21BLBEA9GPRjxlf4lofmlTOh974L1SkgCo3tRj1umqunck6D3lKimZ0CM"
        },
        {
          "path": "gitdb/v1/log/00000000000000000002.enc",
          "status": "A",
          "body": "g0z0pEE_9x8sjGadYsoWHQUdQdQxu9Q_MY2LQCpjFNCk3UZQtl-KvSQwO64zTkt7MdoPWyVPuKe6Snyc17x49Cpp7WnO9QrL2UUuno23mleJVLjMxv1cCejqBUmgLIZYC8SlzBYlOL03HzE7ja8SwX7kbmKusAu8zEclvHQJbKSYBCNedaF9qPKZr552C69K7_UFbbbA"
        }
      ]
    },
    {
      "call": "todos.upsert({ id: \"t1\", title: \"Ship it\", done: true })",
      "message": "gitdb sync encrypted batch 4",
      "files": [
        {
          "path": "gitdb/v1/manifest.enc",
          "status": "M",
          "body": "Mmf3uNKoLTO_v2lz_GI9oTTAA7UeobCwQZJTKnBezuGw2LjvfZZA6iO7-NSoF8Vor3dNhWYwP9dcxOT9CtNMiL85XLI0WSpPPdhn7w8YCfAKTEkyLddE0GNfASrw8F3Nduyok7th01S2k9QfvHqix8MiH2JdEYAUNHW-pgb3pxduYJlIKLMRfw3ddcJ2m103XJ4_QSKfhPkD-UHY-zglTtaDVGnOSPkONFjwr9Pz9f3MB57tVmUBzh6tgs4lKlCQyYqLxBH0BJPlIUtiu5TuSShOAW6eH50-trcM8QbDRJ7z5wHuhQoUWD1ZdGBeaZXqFxK6qYhTZRhP0hWlMI7sLIPlJ0vVA0osd27E9zWh32zW0c5FO5kUKpr6p9fMrSqnMtruXjMu"
        },
        {
          "path": "gitdb/v1/log/00000000000000000003.enc",
          "status": "A",
          "body": "cltdN6eiZNazGgS09FenWdgS9DHbuBicp1jRay0EzE5oQLekuu41KxAT9mB_0iW_BR3aA4WyNWgNfgiQ5gIDz3ywWQEBx5jCflr6vMRPy7hdZG3oJrM_dw1-zY0QkaaLmCwGdgcdjXTyMreuO19P4yUy3A0"
        },
        {
          "path": "gitdb/v1/log/00000000000000000004.enc",
          "status": "A",
          "body": "Tk6jc3Mx1Yfy6YCRqA_8E9kXuPyJ9T-zOM7izXxg7pa-O2F8dtLD9g-hZGojlH_eT7VfL3ciFY6DADGLccleEfDci-kF5esSTLo_uoFBoDFT39SzH72xHKbIWKSD9Y3K2tB3wZKDtqMK_KIa5GbHo73l5-waTjaLpWfa216g20uAYP2rrgvE6sFbJo2mZnM_1kEh9m4"
        }
      ]
    },
    {
      "call": "todos.deleteWhere({ done: true })",
      "message": "gitdb sync encrypted batch 5",
      "files": [
        {
          "path": "gitdb/v1/manifest.enc",
          "status": "M",
          "body": "lCwiAxwwb20vUbBikEspgxvlYeB02bSiTh61TE_IxAlbJepULQ6JWD2zNes93fQLMud_20ubH1dVqHS35rgIDhZFddX_uuRWatVKDoPfy0XQrOSru0xEetv4rEIj3qW_xwMjfFSD5AxX7GxwmhiGOCFyXvY2MxeSbWTxPXoEx0An8Vq2kCIDGl_46VC4HUT6nsU3c1UTXn8rujNeKEvCAu78KeTX9jC-Utov0GPd0rx1r0aYlpewizfEao6pOAFKfwSIlejgLYsqg1yKiL6AQDhj_u-TJlWaEfMmkRsSfjzioFpHznLyRR1mYaoBSXus1FNCPExWnxpg_W1i4gcSlKRLihq1IQqoHfVdwcUBIgaJZE4MJGxxdIv1ZOW8gporWbKw6m9YHFVlIl_jX_WskSpQB4UIZbgjavvPgEs"
        },
        {
          "path": "gitdb/v1/log/00000000000000000005.enc",
          "status": "A",
          "body": "x_TtlVQUmFjXqCd7VYYG2h0zKdzNreMm6RPIkPL_-v5qLv9zGKbBMrTJephScKuQok7PmacsaVip3R9RoJQ4oeb0NFdkHWpJbvrr5x3NwQx0W_63ZUrcU6gFI8m6UWZWOXBbRCWGwbKSSf2T7P0xp_OVa1J3Kw"
        }
      ]
    }
  ]
};
